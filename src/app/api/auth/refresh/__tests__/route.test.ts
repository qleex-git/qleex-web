import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '../route'
import { __resetMemoryBucketsForTests } from '@/lib/server/rate-limit'

// Build a same-origin POST to /api/auth/refresh carrying the qleex_rt cookie.
function makeReq(opts: { cookie?: string | null; host?: string } = {}): NextRequest {
  const host = opts.host ?? 'master.qleex.com'
  const headers = new Headers({
    host,
    origin: `https://${host}`,
    'content-type': 'application/json',
    'x-real-ip': '203.0.113.7',
  })
  if (opts.cookie !== null) headers.set('cookie', opts.cookie ?? 'qleex_rt=current-rt')
  return new NextRequest(`https://${host}/api/auth/refresh`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ deviceId: 'device-A' }),
  })
}

function backendJson(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

describe('/api/auth/refresh POST — cookie lifecycle', () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    __resetMemoryBucketsForTests()
    fetchSpy = vi.spyOn(globalThis, 'fetch')
  })
  afterEach(() => {
    fetchSpy.mockRestore()
    vi.unstubAllEnvs()
  })

  it('grace race (409 REFRESH_GRACE_RETRY) → 401 to client WITHOUT deleting the cookie', async () => {
    // The winning concurrent refresh already rotated the cookie; this loser must
    // NOT wipe it, so the client retry-once can use the fresh RT.
    fetchSpy.mockResolvedValue(
      backendJson(409, { success: false, error: 'race', errorCode: 'REFRESH_GRACE_RETRY' })
    )
    const res = await POST(makeReq())
    expect(res.status).toBe(401) // client contract stays 401 (retry + interceptor)
    expect(res.cookies.get('qleex_rt')).toBeUndefined() // no Set-Cookie → cookie preserved
  })

  it('surface mismatch (409 REFRESH_SURFACE_MISMATCH) → 401 reason=surface_mismatch, cookie KEPT', async () => {
    // Regression guard for the 2026-07 reload-logout: the RT is valid on ITS OWN
    // surface and the backend deliberately does not delete it. Deleting the cookie
    // here expired every scope incl. the legacy `.qleex.com`-shared one, signing the
    // user out of EVERY surface at once (prod audit: 16 events / 4 users / 3 days).
    fetchSpy.mockResolvedValue(
      backendJson(409, { success: false, error: 'surface', errorCode: 'REFRESH_SURFACE_MISMATCH' })
    )
    const res = await POST(makeReq())
    expect(res.status).toBe(401)
    expect(await res.json()).toMatchObject({ reason: 'surface_mismatch' })
    expect(res.cookies.get('qleex_rt')).toBeUndefined() // no Set-Cookie → cookie preserved
  })

  it('any other 409 (CONCURRENT_MODIFICATION) → 503 transient, cookie KEPT', async () => {
    // A lost same-RT rotation race. A conflict is never proof of a dead RT.
    fetchSpy.mockResolvedValue(
      backendJson(409, { success: false, error: 'conflict', errorCode: 'CONCURRENT_MODIFICATION' })
    )
    const res = await POST(makeReq())
    expect(res.status).toBe(503)
    expect(res.cookies.get('qleex_rt')).toBeUndefined()
  })

  it('terminal 401 (invalid/expired RT) → 401 AND deletes the cookie', async () => {
    fetchSpy.mockResolvedValue(
      backendJson(401, { success: false, error: 'invalid', errorCode: 'UNAUTHORIZED' })
    )
    const res = await POST(makeReq())
    expect(res.status).toBe(401)
    expect(res.cookies.get('qleex_rt')?.value).toBe('') // delete marker
  })

  it('malformed 2xx (missing tokens) → 503 AND keeps the cookie (our bug, not a dead session)', async () => {
    fetchSpy.mockResolvedValue(backendJson(200, { success: true, data: {} }))
    const res = await POST(makeReq())
    expect(res.status).toBe(503)
    expect(res.cookies.get('qleex_rt')).toBeUndefined() // no Set-Cookie → cookie preserved
  })

  it('backend 500 (INTERNAL_ERROR) → 503 to client AND keeps the cookie (transient)', async () => {
    fetchSpy.mockResolvedValue(
      backendJson(500, { success: false, error: 'boom', errorCode: 'INTERNAL_ERROR' })
    )
    const res = await POST(makeReq())
    expect(res.status).toBe(503)
    expect(res.cookies.get('qleex_rt')).toBeUndefined()
  })

  it('backend unreachable (fetch throws) → 503 AND keeps the cookie (transient)', async () => {
    fetchSpy.mockRejectedValue(new Error('ECONNREFUSED'))
    const res = await POST(makeReq())
    expect(res.status).toBe(503)
    expect(res.cookies.get('qleex_rt')).toBeUndefined()
  })

  it('happy path → 200, rotates the cookie to the new RT', async () => {
    fetchSpy.mockResolvedValue(
      backendJson(200, { success: true, data: { accessToken: 'AT', refreshToken: 'RT2' } })
    )
    const res = await POST(makeReq())
    expect(res.status).toBe(200)
    expect((await res.json()).accessToken).toBe('AT')
    expect(res.cookies.get('qleex_rt')?.value).toBe('RT2')
  })

  it('no cookie → 401 No session, never calls the backend', async () => {
    const res = await POST(makeReq({ cookie: null }))
    expect(res.status).toBe(401)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('rotates host-only AND evicts the legacy .qleex.com-shared cookie (cutover)', async () => {
    fetchSpy.mockResolvedValue(
      backendJson(200, { success: true, data: { accessToken: 'AT', refreshToken: 'RT2' } })
    )
    const res = await POST(makeReq({ host: 'master.qleex.com' }))
    // The rotated host-only cookie survives (not clobbered by the legacy delete)...
    expect(res.cookies.get('qleex_rt')?.value).toBe('RT2')
    // ...and a SEPARATE expired Domain=.qleex.com line evicts the legacy shadow.
    const setCookies = res.headers.getSetCookie()
    const legacy = setCookies.find((c) => /qleex_rt=;/.test(c) && /Domain=\.qleex\.com/i.test(c))
    expect(legacy).toBeDefined()
    expect(legacy).toMatch(/Max-Age=0/i)
  })

  it('rotated cookie is scoped to Path=/ so it is delivered on every same-origin cold refresh', async () => {
    // Root cause of the hard-reload / PWA-relaunch logout: an /api/auth-scoped RT
    // cookie was withheld on the cold refresh POST → BFF saw "No session" → logout.
    // The live cookie MUST be root-path now.
    fetchSpy.mockResolvedValue(
      backendJson(200, { success: true, data: { accessToken: 'AT', refreshToken: 'RT2' } })
    )
    const res = await POST(makeReq({ host: 'master.qleex.com' }))
    const live = res.headers.getSetCookie().find((c) => /^qleex_rt=RT2\b/.test(c))
    expect(live).toBeDefined()
    expect(live).toMatch(/;\s*Path=\/(;|\s|$)/i) // Path=/ …
    expect(live).not.toMatch(/Path=\/api\/auth/i) // … NOT the old endpoint scope
  })

  it('evicts the pre-cutover host-only /api/auth cookie so it cannot shadow the root one', async () => {
    fetchSpy.mockResolvedValue(
      backendJson(200, { success: true, data: { accessToken: 'AT', refreshToken: 'RT2' } })
    )
    const res = await POST(makeReq({ host: 'master.qleex.com' }))
    // A host-only (NO Domain attr) expiry at Path=/api/auth must be emitted.
    const staleHostOnly = res.headers.getSetCookie().find(
      (c) => /^qleex_rt=;/.test(c) && /Path=\/api\/auth/i.test(c) && !/Domain=/i.test(c),
    )
    expect(staleHostOnly).toBeDefined()
    expect(staleHostOnly).toMatch(/Max-Age=0/i)
  })

  it('forwards the originating surface host to the backend as X-Qleex-Surface', async () => {
    fetchSpy.mockResolvedValue(
      backendJson(200, { success: true, data: { accessToken: 'AT', refreshToken: 'RT2' } })
    )
    await POST(makeReq({ host: 'admin.qleex.com' }))
    const headers = fetchSpy.mock.calls[0]?.[1]?.headers as Record<string, string>
    expect(headers['X-Qleex-Surface']).toBe('admin.qleex.com')
  })

  it('re-stamps qleex_did server-side so WebKit ITP cannot cap it at 7 days', async () => {
    // The client writes this id with `document.cookie`, which Safari caps at 7 days
    // while the server-set 30-day qleex_rt survives — a returning iOS user arrived
    // with a live RT and a regenerated device id. Re-issuing the SAME value via
    // Set-Cookie exempts it from the cap.
    fetchSpy.mockResolvedValue(
      backendJson(200, { success: true, data: { accessToken: 'AT', refreshToken: 'RT2' } })
    )
    const did = '3f2504e0-4f89-41d3-9a0c-0305e82c3301'
    const res = await POST(makeReq({ cookie: `qleex_rt=current-rt; qleex_did=${did}` }))
    const stamped = res.headers.getSetCookie().find((c) => c.startsWith('qleex_did='))
    expect(stamped).toBeDefined()
    expect(stamped).toContain(did)
    expect(stamped).toMatch(/Max-Age=34560000/) // 400 days, same as device-id.ts
    expect(stamped).toMatch(/;\s*Path=\/(;|\s|$)/i)
    expect(stamped).not.toMatch(/Domain=/i) // host-only, mirroring the client write
    expect(stamped).not.toMatch(/HttpOnly/i) // device-id.ts must still read it
  })

  it('never echoes a device id that is not a UUIDv4', async () => {
    fetchSpy.mockResolvedValue(
      backendJson(200, { success: true, data: { accessToken: 'AT', refreshToken: 'RT2' } })
    )
    const res = await POST(makeReq({ cookie: 'qleex_rt=current-rt; qleex_did=not-a-uuid' }))
    expect(res.headers.getSetCookie().some((c) => c.startsWith('qleex_did='))).toBe(false)
  })

  it('stamping the device cookie does not drop the raw stale-RT eviction lines', async () => {
    // Ordering contract: persistDeviceCookie goes through `res.cookies.*`, which
    // re-serialises the whole set-cookie header. Called AFTER clearStaleRtCookies it
    // would silently wipe the raw Max-Age=0 lines and let a stale scope shadow the RT.
    fetchSpy.mockResolvedValue(
      backendJson(200, { success: true, data: { accessToken: 'AT', refreshToken: 'RT2' } })
    )
    const res = await POST(
      makeReq({ cookie: 'qleex_rt=current-rt; qleex_did=3f2504e0-4f89-41d3-9a0c-0305e82c3301' })
    )
    const setCookies = res.headers.getSetCookie()
    expect(setCookies.some((c) => c.startsWith('qleex_did='))).toBe(true)
    expect(setCookies.some((c) => /^qleex_rt=;/.test(c) && /Path=\/api\/auth/i.test(c))).toBe(true)
    expect(setCookies.some((c) => /^qleex_rt=;/.test(c) && /Domain=\.qleex\.com/i.test(c))).toBe(true)
    expect(setCookies.some((c) => /^qleex_rt=RT2\b/.test(c))).toBe(true)
  })

  it('does NOT emit a legacy-clear line off the qleex.com family (dev/preview)', async () => {
    fetchSpy.mockResolvedValue(
      backendJson(200, { success: true, data: { accessToken: 'AT', refreshToken: 'RT2' } })
    )
    const res = await POST(makeReq({ host: 'localhost:3000' }))
    const setCookies = res.headers.getSetCookie()
    expect(setCookies.some((c) => /Domain=\.qleex\.com/i.test(c))).toBe(false)
  })
})
