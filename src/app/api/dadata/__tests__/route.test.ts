import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { POST, __resetTokenWarnedForTests } from '../route'
import { __resetMemoryBucketsForTests } from '@/lib/server/rate-limit'

/**
 * Build a fake-but-shape-valid JWT for default test happy-paths. Phase 9
 * (VB7) replaced the `Bearer aaaa…aaaa` regex check with JWT-shape validation
 * (3 segments / base64url payload / `exp` in the future / non-blank `sub`).
 * Tests still need a passing token by default; this helper builds one without
 * pulling a real JWT library.
 */
function buildShapeValidJwt(overrides: Partial<{ exp: number; sub: string }> = {}): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const payload = base64UrlEncode(JSON.stringify({
    sub: overrides.sub ?? 'test-user-id',
    exp: overrides.exp ?? Math.floor(Date.now() / 1000) + 3600,
  }))
  // Signature segment is required by the shape gate but its bytes are never
  // verified (no JWKS). A short placeholder is fine.
  return `${header}.${payload}.sig`
}

function base64UrlEncode(s: string): string {
  return Buffer.from(s, 'utf-8').toString('base64')
    .replace(/=+$/, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
}

/**
 * Build a same-origin Bearer-authenticated POST request to the route.
 * Default Bearer is a shape-valid JWT (post-VB7). URL host always matches
 * Origin so sameOrigin() accepts.
 */
function makeReq(opts: {
  body?: unknown
  op?: 'reverse'
  bearer?: string | null
  origin?: string
  host?: string
} = {}): NextRequest {
  const host = opts.host ?? 'qleex.com'
  const origin = opts.origin === null ? null : (opts.origin ?? `https://${host}`)
  const headers = new Headers({
    'host': host,
    'content-type': 'application/json',
    'x-real-ip': '203.0.113.1',
  })
  if (origin) headers.set('origin', origin)
  if (opts.bearer === undefined) {
    headers.set('authorization', `Bearer ${buildShapeValidJwt()}`)
  } else if (opts.bearer !== null) {
    headers.set('authorization', opts.bearer)
  }

  const url = `https://${host}/api/dadata${opts.op ? `?op=${opts.op}` : ''}`
  // NextRequest's body must be a Web Request body; JSON.stringify into the init
  // body field; the route's req.json() will parse it.
  return new NextRequest(url, {
    method: 'POST',
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  })
}

describe('/api/dadata POST — hardened proxy', () => {
  let warnSpy: ReturnType<typeof vi.spyOn>
  let fetchSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    __resetTokenWarnedForTests()
    __resetMemoryBucketsForTests()
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    fetchSpy = vi.spyOn(globalThis, 'fetch')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    warnSpy.mockRestore()
    fetchSpy.mockRestore()
  })

  // ── auth + origin gates ──────────────────────────────────────────────

  it('rejects cross-origin request with 403', async () => {
    vi.stubEnv('DADATA_TOKEN', 'fake-token')
    const req = makeReq({ origin: 'https://attacker.example' })
    const res = await POST(req)
    expect(res.status).toBe(403)
  })

  it('rejects request without Bearer with 401', async () => {
    vi.stubEnv('DADATA_TOKEN', 'fake-token')
    const req = makeReq({ bearer: null })
    const res = await POST(req)
    expect(res.status).toBe(401)
  })

  it('rejects request with malformed Bearer (too short) with 401', async () => {
    vi.stubEnv('DADATA_TOKEN', 'fake-token')
    const req = makeReq({ bearer: 'Bearer short' })
    const res = await POST(req)
    expect(res.status).toBe(401)
  })

  // ── token-missing graceful degrade ──────────────────────────────────

  it('returns empty suggestions and logs WARN once when token absent', async () => {
    vi.stubEnv('DADATA_TOKEN', '')
    const req1 = makeReq({ body: { query: 'москва' } })
    const res1 = await POST(req1)
    expect(res1.status).toBe(200)
    expect(await res1.json()).toEqual({ suggestions: [] })

    // Second request — same process — should NOT re-log.
    const req2 = makeReq({ body: { query: 'питер' } })
    await POST(req2)

    expect(warnSpy).toHaveBeenCalledTimes(1)
    expect(warnSpy.mock.calls[0]?.[0]).toContain('DADATA_TOKEN is not set')
    // Upstream DaData must not be called when token is absent.
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('does not log token WARN when token is set', async () => {
    vi.stubEnv('DADATA_TOKEN', 'fake-token')
    fetchSpy.mockResolvedValue(
      new Response(JSON.stringify({ suggestions: [{ value: 'Москва' }] }), { status: 200 }),
    )
    const req = makeReq({ body: { query: 'мос' } })
    await POST(req)
    // Only DaData-upstream-error WARN would fire; here upstream returns 200.
    expect(warnSpy).not.toHaveBeenCalled()
  })

  // ── body validation ──────────────────────────────────────────────────

  it('returns 400 when body is not valid JSON', async () => {
    vi.stubEnv('DADATA_TOKEN', 'fake-token')
    const headers = new Headers({
      'host': 'qleex.com',
      'origin': 'https://qleex.com',
      'authorization': `Bearer ${buildShapeValidJwt()}`,
      'content-type': 'application/json',
      'x-real-ip': '203.0.113.2',
    })
    const req = new NextRequest('https://qleex.com/api/dadata', {
      method: 'POST',
      headers,
      body: 'not-json{',
    })
    const res = await POST(req)
    expect(res.status).toBe(400)
  })

  it.each([
    ['null body', null],
    ['array body', [1, 2, 3]],
    ['number body', 42],
    ['string body', 'oops'],
  ])('returns 400 when body is %s (not a JSON object)', async (_label, payload) => {
    vi.stubEnv('DADATA_TOKEN', 'fake-token')
    const req = makeReq({ body: payload })
    const res = await POST(req)
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'Body must be a JSON object' })
    // Critically: must NOT crash with TypeError. Pre-fix, body=null raised
    // "Cannot read properties of null (reading 'query')" on the downstream
    // index inside handleSuggest.
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('returns empty suggestions for a blank query (suggest opens from 1 char)', async () => {
    vi.stubEnv('DADATA_TOKEN', 'fake-token')
    const req = makeReq({ body: { query: '   ' } })
    const res = await POST(req)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ suggestions: [] })
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  // ── happy path: suggest ──────────────────────────────────────────────

  it('forwards suggest call with Token header and returns suggestions', async () => {
    vi.stubEnv('DADATA_TOKEN', 'real-token-xyz')
    fetchSpy.mockResolvedValue(
      new Response(
        JSON.stringify({ suggestions: [{ value: 'Москва, Тверская ул., 1' }] }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    )

    const req = makeReq({ body: { query: 'москва тверская' } })
    const res = await POST(req)

    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.suggestions).toHaveLength(1)
    expect(data.suggestions[0].value).toBe('Москва, Тверская ул., 1')

    // Verify upstream called with Token header (server holds the secret).
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    const [, init] = fetchSpy.mock.calls[0]!
    const headers = (init as RequestInit).headers as Record<string, string>
    expect(headers.Authorization).toBe('Token real-token-xyz')
  })

  it('drops disallowed body params before forwarding', async () => {
    vi.stubEnv('DADATA_TOKEN', 'real-token-xyz')
    fetchSpy.mockResolvedValue(
      new Response(JSON.stringify({ suggestions: [] }), { status: 200 }),
    )

    const req = makeReq({
      body: {
        query: 'москва',
        // language is allowlisted; injection is not.
        language: 'ru',
        injection: 'should-be-dropped',
        secrets: { api_key: 'leak-attempt' },
      },
    })
    await POST(req)

    const [, init] = fetchSpy.mock.calls[0]!
    const forwarded = JSON.parse((init as RequestInit).body as string)
    expect(forwarded.language).toBe('ru')
    expect(forwarded).not.toHaveProperty('injection')
    expect(forwarded).not.toHaveProperty('secrets')
  })

  // ── happy path: reverse ──────────────────────────────────────────────

  it('forwards reverse-geocode op with lat/lon', async () => {
    vi.stubEnv('DADATA_TOKEN', 'real-token-xyz')
    fetchSpy.mockResolvedValue(
      new Response(
        JSON.stringify({ suggestions: [{ value: 'г Москва' }] }),
        { status: 200 },
      ),
    )

    const req = makeReq({
      op: 'reverse',
      body: { lat: 55.7558, lon: 37.6173 },
    })
    const res = await POST(req)

    expect(res.status).toBe(200)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    const url = fetchSpy.mock.calls[0]![0]
    expect(url).toContain('geolocate')
  })

  it('allows reverse-geocode ANONYMOUSLY (no Bearer) — powers first-visit city detect', async () => {
    vi.stubEnv('DADATA_TOKEN', 'real-token-xyz')
    fetchSpy.mockResolvedValue(
      new Response(JSON.stringify({ suggestions: [{ value: 'г Москва' }] }), { status: 200 }),
    )
    const req = makeReq({ op: 'reverse', bearer: null, body: { lat: 55.7558, lon: 37.6173 } })
    const res = await POST(req)
    expect(res.status).toBe(200) // NOT 401 — reverse is open
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('still requires a Bearer for suggest (anonymous suggest stays 401)', async () => {
    vi.stubEnv('DADATA_TOKEN', 'real-token-xyz')
    const req = makeReq({ bearer: null, body: { query: 'москва' } })
    const res = await POST(req)
    expect(res.status).toBe(401)
  })

  it('rejects reverse-geocode with out-of-range lat/lon as 400', async () => {
    vi.stubEnv('DADATA_TOKEN', 'real-token-xyz')
    const req = makeReq({
      op: 'reverse',
      body: { lat: 999, lon: 0 },
    })
    const res = await POST(req)
    expect(res.status).toBe(400)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('rejects reverse-geocode with non-numeric lat/lon as 400', async () => {
    vi.stubEnv('DADATA_TOKEN', 'real-token-xyz')
    const req = makeReq({
      op: 'reverse',
      body: { lat: 'oops', lon: 0 },
    })
    const res = await POST(req)
    expect(res.status).toBe(400)
  })

  // ── DaData upstream failure → graceful 502 ────────────────────────────

  it('logs WARN and returns 502 with empty suggestions on upstream non-OK', async () => {
    vi.stubEnv('DADATA_TOKEN', 'real-token-xyz')
    fetchSpy.mockResolvedValue(new Response('upstream broke', { status: 503 }))

    const req = makeReq({ body: { query: 'москва' } })
    const res = await POST(req)

    expect(res.status).toBe(502)
    expect(await res.json()).toEqual({ suggestions: [] })
    expect(warnSpy).toHaveBeenCalledTimes(1)
    const msg = warnSpy.mock.calls[0]?.[0] as string
    expect(msg).toContain('suggest upstream non-OK: 503')
    // Status only — no upstream body, no request body, no token.
    expect(msg).not.toContain('upstream broke')
    expect(msg).not.toContain('москва')
    expect(msg).not.toContain('real-token-xyz')
  })

  it('logs reverse upstream failure with reverse-tag', async () => {
    vi.stubEnv('DADATA_TOKEN', 'real-token-xyz')
    fetchSpy.mockResolvedValue(new Response('boom', { status: 500 }))

    const req = makeReq({
      op: 'reverse',
      body: { lat: 55.7, lon: 37.6 },
    })
    const res = await POST(req)

    expect(res.status).toBe(502)
    expect(warnSpy.mock.calls[0]?.[0]).toContain('reverse upstream non-OK: 500')
  })

  // ── Phase 9 (audit-2026-05-09) — JWT shape + RFC 7235 + rate-limit headers ─

  it('VB7: rejects "Bearer aaa…" padded sanity-only string with 401', async () => {
    // The old regex `[A-Za-z0-9._-]{20,}` admitted this. The new JWT shape
    // check requires 3 segments / base64url payload / exp / sub — the audit
    // (VB7) flagged the old gate as theatre.
    const req = makeReq({ bearer: `Bearer ${'a'.repeat(40)}` })
    const res = await POST(req)
    expect(res.status).toBe(401)
  })

  it('VB7: rejects expired JWT with 401 and exposes error_param', async () => {
    const expiredToken = buildShapeValidJwt({ exp: Math.floor(Date.now() / 1000) - 7200 })
    const req = makeReq({ bearer: `Bearer ${expiredToken}` })
    const res = await POST(req)
    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error_param).toBe('expired')
  })

  it('VB7: rejects JWT with non-3-segment shape', async () => {
    const req = makeReq({ bearer: 'Bearer aaa.bbb' })
    const res = await POST(req)
    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error_param).toBe('malformed_format')
  })

  it('VB7: rejects JWT missing sub claim', async () => {
    const tokenWithoutSub = buildShapeValidJwt({ sub: '' })
    const req = makeReq({ bearer: `Bearer ${tokenWithoutSub}` })
    const res = await POST(req)
    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error_param).toBe('missing_or_invalid_sub')
  })

  it('RFC 7235: 401 carries WWW-Authenticate: Bearer challenge header', async () => {
    const req = makeReq({ bearer: 'Bearer not-a-jwt' })
    const res = await POST(req)
    expect(res.status).toBe(401)
    expect(res.headers.get('www-authenticate')).toMatch(/^Bearer\b/)
  })

  it('rate-limit metadata: success path carries X-RateLimit-* headers', async () => {
    vi.stubEnv('DADATA_TOKEN', 'real-token-xyz')
    fetchSpy.mockResolvedValue(new Response(JSON.stringify({ suggestions: [] }), { status: 200 }))

    const req = makeReq({ body: { query: 'москва' } })
    const res = await POST(req)

    expect(res.status).toBe(200)
    expect(res.headers.get('x-ratelimit-limit')).toBe('60')
    expect(res.headers.get('x-ratelimit-remaining')).toBe('59')
    expect(res.headers.get('x-ratelimit-reset')).toBe('60')
  })

  it('rate-limit metadata: 429 includes Retry-After', async () => {
    // Exhaust the 60-request budget on a single IP. Each warm-up call needs a
    // fresh Response — `Response.body` is single-read, so a shared instance
    // throws "Body is unusable" on the second await res.json().
    vi.stubEnv('DADATA_TOKEN', 'real-token-xyz')
    fetchSpy.mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify({ suggestions: [] }), { status: 200 })),
    )
    for (let i = 0; i < 60; i += 1) {
      await POST(makeReq({ body: { query: 'москва' } }))
    }
    const overflow = await POST(makeReq({ body: { query: 'москва' } }))
    expect(overflow.status).toBe(429)
    expect(overflow.headers.get('retry-after')).toBe('60')
    expect(overflow.headers.get('x-ratelimit-remaining')).toBe('0')
  })
})
