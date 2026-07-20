import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '../route'
import { __resetMemoryBucketsForTests } from '@/lib/server/rate-limit'

function makeReq(opts: { host?: string; origin?: string; cookie?: string } = {}): NextRequest {
  const host = opts.host ?? 'master.qleex.com'
  const headers = new Headers({
    host,
    origin: opts.origin ?? `https://${host}`,
    'content-type': 'application/json',
  })
  if (opts.cookie) headers.set('cookie', opts.cookie)
  return new NextRequest(`https://${host}/api/auth/logout`, { method: 'POST', headers })
}

beforeEach(() => {
  __resetMemoryBucketsForTests()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('/api/auth/logout POST — clears every RT scope', () => {
  it('deletes the current root-path host-only cookie', async () => {
    const res = await POST(makeReq())
    expect(res.status).toBe(200)
    const del = res.headers.getSetCookie().find(
      (c) => c.startsWith('qleex_rt=;') && /;\s*Path=\/(;|\s|$)/i.test(c) && !/Domain=/i.test(c),
    )
    expect(del).toBeDefined()
    expect(del).toMatch(/Max-Age=0|Expires=/i)
  })

  it('evicts the stale /api/auth host-only cookie', async () => {
    const res = await POST(makeReq())
    const stale = res.headers.getSetCookie().find(
      (c) => c.startsWith('qleex_rt=;') && /Path=\/api\/auth/i.test(c) && !/Domain=/i.test(c),
    )
    expect(stale).toBeDefined()
  })

  it('evicts the legacy .qleex.com-shared cookie off the qleex.com family', async () => {
    const res = await POST(makeReq({ host: 'master.qleex.com' }))
    const legacy = res.headers.getSetCookie().find(
      (c) => c.startsWith('qleex_rt=;') && /Domain=\.qleex\.com/i.test(c),
    )
    expect(legacy).toBeDefined()
  })

  it('revokes the session upstream before dropping the cookie', async () => {
    // Cookie-only logout left the refresh-token row live for its full 30 days:
    // a captured RT kept minting access tokens after the user signed out.
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 200 }))
    const res = await POST(makeReq({ cookie: 'qleex_rt=MvpDu3fI4yH4O5P7I4uqDbJhrq-ez3IhJoaHyvug-dY' }))
    expect(res.status).toBe(200)
    expect(fetchSpy).toHaveBeenCalledOnce()
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/\/api\/v1\/auth\/logout$/)
    expect(JSON.parse(init.body as string)).toEqual({ refreshToken: 'MvpDu3fI4yH4O5P7I4uqDbJhrq-ez3IhJoaHyvug-dY' })
  })

  it('still signs the user out locally when the backend is unreachable', async () => {
    // A user must always be able to leave. The cookie dies either way.
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('ECONNREFUSED'))
    const res = await POST(makeReq({ cookie: 'qleex_rt=MvpDu3fI4yH4O5P7I4uqDbJhrq-ez3IhJoaHyvug-dY' }))
    expect(res.status).toBe(200)
    expect(res.headers.getSetCookie().some((c) => c.startsWith('qleex_rt=;'))).toBe(true)
  })

  it('skips the upstream call when there is no cookie to revoke', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const res = await POST(makeReq())
    expect(res.status).toBe(200)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('rate-limits the upstream hop but STILL signs the user out', async () => {
    // The route makes an upstream call now, so it must not be a free amplifier —
    // but a limiter that could trap someone inside a session would be worse.
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 200 }))
    for (let i = 0; i < 60; i++) await POST(makeReq({ cookie: 'qleex_rt=MvpDu3fI4yH4O5P7I4uqDbJhrq-ez3IhJoaHyvug-dY' }))
    fetchSpy.mockClear()

    const res = await POST(makeReq({ cookie: 'qleex_rt=MvpDu3fI4yH4O5P7I4uqDbJhrq-ez3IhJoaHyvug-dY' }))
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(res.status).toBe(200)
    expect(res.headers.getSetCookie().some((c) => c.startsWith('qleex_rt=;'))).toBe(true)
  })

  it('emits the legacy .qleex.com qleex_did eviction AND keeps every raw line intact', async () => {
    // Ordering invariant: these are raw `headers.append` lines, and ANY later
    // `res.cookies.*` call re-serialises the whole set-cookie header and drops
    // them. Pinned here because this route has three cookie mutations and is the
    // most likely place for a future one to be appended in the wrong order.
    const res = await POST(makeReq({ cookie: 'qleex_rt=MvpDu3fI4yH4O5P7I4uqDbJhrq-ez3IhJoaHyvug-dY' }))
    const setCookies = res.headers.getSetCookie()
    expect(setCookies.some((c) => c.startsWith('qleex_did=;') && /Domain=\.qleex\.com/i.test(c))).toBe(true)
    expect(setCookies.some((c) => c.startsWith('qleex_rt=;') && /Path=\/api\/auth/i.test(c))).toBe(true)
    expect(setCookies.some((c) => c.startsWith('qleex_rt=;') && /Domain=\.qleex\.com/i.test(c))).toBe(true)
    expect(setCookies.some((c) => c.startsWith('qleex_rt=;') && !/Domain=/i.test(c))).toBe(true)
  })

  it('skips the upstream call for a cookie that cannot be a refresh token', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const res = await POST(makeReq({ cookie: 'qleex_rt=not a token!' }))
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(res.headers.getSetCookie().some((c) => c.startsWith('qleex_rt=;'))).toBe(true)
  })

  it('rejects a cross-origin request (403)', async () => {
    const res = await POST(makeReq({ origin: 'https://evil.example.com' }))
    expect(res.status).toBe(403)
  })
})
