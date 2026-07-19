import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { POST as refreshRoute } from '../route'
import { refreshSession, __resetRefreshDedup } from '@/lib/auth-session'
import { __resetMemoryBucketsForTests } from '@/lib/server/rate-limit'

/**
 * End-to-end guard for the reload / PWA-relaunch logout class of bug.
 *
 * The unit tests cover each layer in isolation (the BFF route's cookie
 * behaviour; the client's status→outcome classification). This test WELDS them:
 * the browser's `fetch('/api/auth/refresh')` is routed through the REAL BFF
 * route handler carrying (or omitting) the RT cookie, and only the BFF→backend
 * hop is mocked. So a regression where the two halves silently disagree — the
 * exact shape of the "cookie present → still logged in / cookie absent →
 * no_cookie" contract that broke — fails here instead of in production.
 */

vi.mock('@/lib/device-id', () => ({ getDeviceId: () => 'device-A' }))

const HOST = 'master.qleex.com'

// Answers the BFF→backend hop (`/api/v1/auth/refresh`). Set per test.
let backendResponder: () => Response

function backendJson(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

// Route the client's `fetch('/api/auth/refresh')` into the real BFF handler with
// the given cookie state; the BFF's own `fetch(backend)` is answered by
// `backendResponder`. This is the single seam that lets both real code paths run.
function installFetchWeld(opts: { cookie?: string | null }) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: unknown, init?: unknown) => {
    const url = typeof input === 'string' ? input : (input as Request).url
    if (url.includes('/api/v1/auth/refresh')) {
      return backendResponder()
    }
    if (url === '/api/auth/refresh') {
      const headers = new Headers({
        host: HOST,
        origin: `https://${HOST}`,
        'content-type': 'application/json',
        'x-real-ip': '203.0.113.9',
      })
      if (opts.cookie) headers.set('cookie', opts.cookie)
      const body = (init as { body?: string } | undefined)?.body ?? JSON.stringify({ deviceId: 'device-A' })
      const req = new NextRequest(`https://${HOST}/api/auth/refresh`, { method: 'POST', headers, body })
      return refreshRoute(req)
    }
    throw new Error(`unexpected fetch in weld: ${url}`)
  })
}

describe('cold-bootstrap integration: BFF refresh route ⇄ client refreshSession', () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    __resetRefreshDedup()
    __resetMemoryBucketsForTests()
  })
  afterEach(() => {
    fetchSpy?.mockRestore()
  })

  it('RT cookie present → BFF 200 → client resolves ok (session survives cold start)', async () => {
    backendResponder = () =>
      backendJson(200, { success: true, data: { accessToken: 'AT-new', refreshToken: 'RT-rotated' } })
    fetchSpy = installFetchWeld({ cookie: 'qleex_rt=live-rt' })

    expect(await refreshSession()).toEqual({ status: 'ok', accessToken: 'AT-new' })
  })

  it('RT cookie ABSENT → BFF 401 no_cookie → client definitive(no_cookie) — the exact reload-logout surface', async () => {
    // If the cookie is ever withheld (the Path=/api/auth bug), the BFF sees no
    // cookie and the client must classify it definitive WITH a self-explaining
    // reason — never a silent, reason-less logout.
    backendResponder = () => backendJson(200, {}) // must never be reached (no cookie → no backend call)
    fetchSpy = installFetchWeld({ cookie: null })

    expect(await refreshSession()).toEqual({ status: 'definitive', reason: 'no_cookie' })
  })

  it('backend rejects the RT (terminal 401) → BFF 401 rt_rejected → client definitive(rt_rejected)', async () => {
    backendResponder = () => backendJson(401, { success: false, errorCode: 'UNAUTHORIZED' })
    fetchSpy = installFetchWeld({ cookie: 'qleex_rt=dead-rt' })

    expect(await refreshSession()).toEqual({ status: 'definitive', reason: 'rt_rejected' })
  })

  it('backend 5xx → BFF 503 upstream_error → client transient (session preserved, no logout)', async () => {
    backendResponder = () => backendJson(500, { success: false, errorCode: 'INTERNAL_ERROR' })
    fetchSpy = installFetchWeld({ cookie: 'qleex_rt=live-rt' })

    expect(await refreshSession()).toEqual({ status: 'transient', reason: 'upstream_error' })
  })

  it('benign grace race (backend 409 REFRESH_GRACE_RETRY) → client retries, never a definitive logout', async () => {
    // First BFF call: backend 409 grace → BFF 401 grace_retry (cookie kept).
    // The client retries once; on the retry the backend has settled → 200.
    let call = 0
    backendResponder = () => {
      call += 1
      return call === 1
        ? backendJson(409, { success: false, errorCode: 'REFRESH_GRACE_RETRY' })
        : backendJson(200, { success: true, data: { accessToken: 'AT-after-grace', refreshToken: 'RT2' } })
    }
    fetchSpy = installFetchWeld({ cookie: 'qleex_rt=racing-rt' })

    expect(await refreshSession()).toEqual({ status: 'ok', accessToken: 'AT-after-grace' })
  })
})
