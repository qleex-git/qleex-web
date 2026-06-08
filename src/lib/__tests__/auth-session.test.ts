import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { refreshSession, subscribeToTokenBroadcast, __resetRefreshDedup } from '../auth-session'

vi.mock('../device-id', () => ({ getDeviceId: () => 'test-device' }))

// Controllable BroadcastChannel stand-in: `emit` simulates a message arriving
// from ANOTHER tab (a real channel never delivers a tab its own posts).
class FakeBroadcastChannel {
  static instances: FakeBroadcastChannel[] = []
  onmessage: ((e: MessageEvent) => void) | null = null
  posted: unknown[] = []
  constructor(public name: string) {
    FakeBroadcastChannel.instances.push(this)
  }
  postMessage(data: unknown) {
    this.posted.push(data)
  }
  close() {}
  emit(data: unknown) {
    this.onmessage?.({ data } as MessageEvent)
  }
}

function theChannel(): FakeBroadcastChannel {
  const ch = FakeBroadcastChannel.instances[0]
  if (!ch) throw new Error('no BroadcastChannel was created')
  return ch
}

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

  it('returns null on non-OK response (RT expired/invalid) — both attempts fail', async () => {
    // The single grace-retry also 401s (genuinely expired RT, not a race) → null.
    fetchSpy
      .mockResolvedValueOnce(new Response('No session', { status: 401 }))
      .mockResolvedValueOnce(new Response('No session', { status: 401 }))
    expect(await refreshSession()).toBeNull()
    expect(fetchSpy).toHaveBeenCalledTimes(2)
  })

  it('returns null on network error (no throw)', async () => {
    fetchSpy.mockRejectedValueOnce(new Error('network down'))
    expect(await refreshSession()).toBeNull()
  })

  it('retries once on a 401 (grace race) and recovers when the cookie has rotated', async () => {
    // Same-device rotation race: the first attempt presents an RT the backend just
    // rotated → 401 (inside the reuse-grace window, NOT a family revoke). The shared
    // HttpOnly cookie has meanwhile rotated; the single retry sends the fresh RT and
    // succeeds — so a benign race no longer cascades into logout.
    fetchSpy
      .mockResolvedValueOnce(new Response('No session', { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ accessToken: 'AT-recovered' }), { status: 200 }))

    expect(await refreshSession()).toEqual({ accessToken: 'AT-recovered' })
    expect(fetchSpy).toHaveBeenCalledTimes(2)
  })

  it('passes an abort signal so a stalled refresh cannot hang forever', async () => {
    // Without a timeout, a stalled fetch would hold the Web Lock and pin the
    // store's `refreshing` flag indefinitely — the login prompt would never show.
    const fakeSignal = { aborted: false } as AbortSignal
    const origTimeout = (AbortSignal as { timeout?: unknown }).timeout
    const timeoutFn = vi.fn(() => fakeSignal)
    ;(AbortSignal as unknown as { timeout: unknown }).timeout = timeoutFn

    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ accessToken: 'AT' }), { status: 200 }),
    )
    await refreshSession()

    expect(timeoutFn).toHaveBeenCalled()
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/auth/refresh',
      expect.objectContaining({ signal: fakeSignal }),
    )
    ;(AbortSignal as unknown as { timeout: unknown }).timeout = origTimeout
  })
})

describe('refreshSession — cross-tab coordination (Web Locks + BroadcastChannel)', () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>
  let origLocks: unknown
  let origBC: unknown
  const locksRequest = vi.fn(
    (_name: string, cb: () => Promise<unknown>) => cb(),
  )

  beforeEach(() => {
    origLocks = (navigator as unknown as { locks?: unknown }).locks
    origBC = (globalThis as unknown as { BroadcastChannel?: unknown }).BroadcastChannel
    FakeBroadcastChannel.instances = []
    locksRequest.mockClear()
    ;(globalThis as unknown as { BroadcastChannel: unknown }).BroadcastChannel =
      FakeBroadcastChannel
    ;(navigator as unknown as { locks: unknown }).locks = { request: locksRequest }
    __resetRefreshDedup()
    fetchSpy = vi.spyOn(globalThis, 'fetch')
  })

  afterEach(() => {
    ;(navigator as unknown as { locks: unknown }).locks = origLocks
    ;(globalThis as unknown as { BroadcastChannel: unknown }).BroadcastChannel = origBC
    fetchSpy.mockRestore()
  })

  it('serialises the refresh through the Web Lock when available', async () => {
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ accessToken: 'AT-locked' }), { status: 200 }),
    )
    const res = await refreshSession()
    expect(locksRequest).toHaveBeenCalledWith('qleex-auth-refresh', expect.any(Function))
    expect(res).toEqual({ accessToken: 'AT-locked' })
  })

  it('broadcasts the rotated AT to sibling tabs', async () => {
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ accessToken: 'AT-bc' }), { status: 200 }),
    )
    await refreshSession()
    const ch = theChannel()
    expect(ch.posted).toContainEqual({ type: 'token', accessToken: 'AT-bc' })
  })

  it('reuses a sibling tab’s freshly broadcast AT instead of replaying the RT', async () => {
    const seen: string[] = []
    subscribeToTokenBroadcast((at) => seen.push(at))
    const ch = theChannel()
    ch.emit({ type: 'token', accessToken: 'AT-from-sibling' })
    expect(seen).toEqual(['AT-from-sibling'])

    const res = await refreshSession()
    expect(res).toEqual({ accessToken: 'AT-from-sibling' })
    // Short-circuited — no network refresh, so no chance to replay the rotated
    // RT and trip the backend's reuse-detection.
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('subscribeToTokenBroadcast stops firing after unsubscribe', () => {
    const seen: string[] = []
    const unsub = subscribeToTokenBroadcast((at) => seen.push(at))
    const ch = theChannel()
    ch.emit({ type: 'token', accessToken: 'first' })
    unsub()
    ch.emit({ type: 'token', accessToken: 'second' })
    expect(seen).toEqual(['first'])
  })
})
