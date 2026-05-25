import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { refreshSession, __resetRefreshDedup } from '../auth-session'

vi.mock('../device-id', () => ({ getDeviceId: () => 'test-device' }))

describe('refreshSession — singleton in-flight dedup', () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    __resetRefreshDedup()
    fetchSpy = vi.spyOn(globalThis, 'fetch')
  })

  afterEach(() => {
    fetchSpy.mockRestore()
  })

  it('two concurrent callers share a single fetch — backend sees ONE refresh', async () => {
    // Regression: page-reload race between Providers' silent-refresh useEffect
    // and axios' 401 retry. Without dedup, both fire `refreshSession()` in
    // parallel; the second uses the stale RT cookie (browser hasn't picked
    // up the rotated Set-Cookie yet) → backend 401 → forceLogout → user
    // wiped on every reload.
    let resolveFetch: (r: Response) => void = () => {}
    const fetchPromise = new Promise<Response>((resolve) => {
      resolveFetch = resolve
    })
    fetchSpy.mockReturnValueOnce(fetchPromise)

    const a = refreshSession()
    const b = refreshSession()

    // Only ONE fetch issued despite two callers.
    expect(fetchSpy).toHaveBeenCalledTimes(1)

    // Same promise reference (dedupe via cached in-flight promise).
    expect(a).toBe(b)

    resolveFetch(new Response(JSON.stringify({ accessToken: 'AT-1' }), { status: 200 }))
    const [resA, resB] = await Promise.all([a, b])

    expect(resA).toEqual({ accessToken: 'AT-1' })
    expect(resB).toEqual({ accessToken: 'AT-1' })
  })

  it('after settle, a new caller can start a fresh refresh', async () => {
    fetchSpy
      .mockResolvedValueOnce(new Response(JSON.stringify({ accessToken: 'AT-1' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ accessToken: 'AT-2' }), { status: 200 }))

    const r1 = await refreshSession()
    expect(r1).toEqual({ accessToken: 'AT-1' })

    const r2 = await refreshSession()
    expect(r2).toEqual({ accessToken: 'AT-2' })

    expect(fetchSpy).toHaveBeenCalledTimes(2)
  })

  it('returns null on non-OK response (RT expired/invalid)', async () => {
    fetchSpy.mockResolvedValueOnce(new Response('No session', { status: 401 }))
    expect(await refreshSession()).toBeNull()
  })

  it('returns null on network error (no throw)', async () => {
    fetchSpy.mockRejectedValueOnce(new Error('network down'))
    expect(await refreshSession()).toBeNull()
  })

  it('failed in-flight refresh still releases the slot (next caller retries)', async () => {
    fetchSpy
      .mockResolvedValueOnce(new Response('No session', { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ accessToken: 'AT-recovered' }), { status: 200 }))

    expect(await refreshSession()).toBeNull()
    expect(await refreshSession()).toEqual({ accessToken: 'AT-recovered' })
    expect(fetchSpy).toHaveBeenCalledTimes(2)
  })
})
