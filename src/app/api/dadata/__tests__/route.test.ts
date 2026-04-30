import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { POST, __resetTokenWarnedForTests } from '../route'
import { __resetMemoryBucketsForTests } from '@/lib/server/rate-limit'

/**
 * Build a same-origin Bearer-authenticated POST request to the route.
 * The Bearer regex requires 20+ url-safe chars; tests pass a fake JWT-shaped
 * string. URL host always matches Origin so sameOrigin() accepts.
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
    headers.set('authorization', `Bearer ${'a'.repeat(40)}`)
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
      'authorization': `Bearer ${'a'.repeat(40)}`,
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

  it('returns empty suggestions for query shorter than 3 chars', async () => {
    vi.stubEnv('DADATA_TOKEN', 'fake-token')
    const req = makeReq({ body: { query: 'мо' } })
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
})
