import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { refreshSession, subscribeToTokenBroadcast, __resetRefreshDedup } from '../auth-session'

vi.mock('../device-id', () => ({ getDeviceId: () => 'test-device' }))

// refreshSession now resolves a discriminated union; `ok` builds the success arm.
const ok = (accessToken: string) => ({ status: 'ok', accessToken })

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

    expect(resA).toEqual(ok('AT-1'))
    expect(resB).toEqual(ok('AT-1'))
  })

  it('after settle, a new caller can start a fresh refresh', async () => {
    fetchSpy
      .mockResolvedValueOnce(new Response(JSON.stringify({ accessToken: 'AT-1' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ accessToken: 'AT-2' }), { status: 200 }))

    const r1 = await refreshSession()
    expect(r1).toEqual(ok('AT-1'))

    const r2 = await refreshSession()
    expect(r2).toEqual(ok('AT-2'))

    expect(fetchSpy).toHaveBeenCalledTimes(2)
  })

  it('returns DEFINITIVE on 401 (RT expired/invalid) without spending a retry', async () => {
    fetchSpy.mockResolvedValueOnce(new Response('No session', { status: 401 }))
    // Non-JSON body → no BFF reason code → falls back to the http_<status> label.
    expect(await refreshSession()).toEqual({ status: 'definitive', reason: 'http_401' })
    // A retry sends the SAME cookie, so it can only help the grace race. Retrying
    // every 401 burned 150 ms and a per-IP refresh slot on every cold start.
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('does NOT retry a surface_mismatch — the RT belongs to another surface and always will', async () => {
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ reason: 'surface_mismatch' }), { status: 401 }),
    )
    expect(await refreshSession()).toEqual({ status: 'definitive', reason: 'surface_mismatch' })
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('does NOT retry no_cookie — there is no cookie for a second attempt to send', async () => {
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ reason: 'no_cookie' }), { status: 401 }),
    )
    expect(await refreshSession()).toEqual({ status: 'definitive', reason: 'no_cookie' })
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('returns DEFINITIVE on 403', async () => {
    fetchSpy.mockResolvedValueOnce(new Response('Forbidden', { status: 403 }))
    expect(await refreshSession()).toEqual({ status: 'definitive', reason: 'http_403' })
    expect(fetchSpy).toHaveBeenCalledTimes(1) // no grace retry on 403
  })

  it('returns TRANSIENT on a network error (no throw, session preserved)', async () => {
    fetchSpy.mockRejectedValueOnce(new Error('network down'))
    expect(await refreshSession()).toEqual({ status: 'transient', reason: 'network' })
  })

  it('returns TRANSIENT on 503 (backend 5xx/unreachable, mapped by the BFF)', async () => {
    fetchSpy.mockResolvedValueOnce(new Response('Upstream error', { status: 503 }))
    expect(await refreshSession()).toEqual({ status: 'transient', reason: 'http_503' })
  })

  it('returns TRANSIENT on 429 (BFF rate limit)', async () => {
    fetchSpy.mockResolvedValueOnce(new Response('Too many', { status: 429 }))
    expect(await refreshSession()).toEqual({ status: 'transient', reason: 'http_429' })
  })

  it('returns TRANSIENT on a 200 with no accessToken (backend/BFF defect)', async () => {
    fetchSpy.mockResolvedValueOnce(new Response(JSON.stringify({}), { status: 200 }))
    expect(await refreshSession()).toEqual({ status: 'transient', reason: 'malformed_ok' })
  })

  it('retries once on a 401 (grace race) and recovers when the cookie has rotated', async () => {
    // Same-device rotation race: the first attempt presents an RT the backend just
    // rotated → 401 (inside the reuse-grace window, NOT a family revoke). The shared
    // HttpOnly cookie has meanwhile rotated; the single retry sends the fresh RT and
    // succeeds — so a benign race no longer cascades into logout.
    fetchSpy
      .mockResolvedValueOnce(new Response(JSON.stringify({ reason: 'grace_retry' }), { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ accessToken: 'AT-recovered' }), { status: 200 }))

    expect(await refreshSession()).toEqual(ok('AT-recovered'))
    expect(fetchSpy).toHaveBeenCalledTimes(2)
  })

  it('gives up after ONE grace retry — a second grace_retry is not retried again', async () => {
    fetchSpy
      .mockResolvedValueOnce(new Response(JSON.stringify({ reason: 'grace_retry' }), { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ reason: 'grace_retry' }), { status: 401 }))
    expect(await refreshSession()).toEqual({ status: 'definitive', reason: 'grace_retry' })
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
  // Real signature is request(name, options?, callback) — the bounded-wait path
  // passes an AbortSignal, so accept both arities.
  const locksRequest = vi.fn(
    (_name: string, optsOrCb: unknown, maybeCb?: () => Promise<unknown>) =>
      typeof optsOrCb === 'function' ? (optsOrCb as () => Promise<unknown>)() : maybeCb!(),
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
    expect(locksRequest).toHaveBeenCalledWith(
      'qleex-auth-refresh',
      // Bounded wait: the lock request itself must be abortable, or a holder that
      // never releases queues every other tab forever.
      expect.objectContaining({ signal: expect.anything() }),
      expect.any(Function),
    )
    expect(res).toEqual(ok('AT-locked'))
  })

  it('refreshes unserialised when the lock never becomes available', async () => {
    // A crashed/hung holder used to queue every other tab indefinitely:
    // `refreshing` stayed true, layouts rendered null, the user saw a white
    // screen and hard-reloaded — the reported symptom (Supabase gotrue-js #1594).
    // MUST be a TimeoutError: `AbortSignal.timeout()` aborts with that name (not
    // AbortError) and Web Locks rejects with the signal's abort reason. A test
    // that hand-rolls an AbortError passes against code that never recovers.
    locksRequest.mockRejectedValueOnce(new DOMException('signal timed out', 'TimeoutError'))
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ accessToken: 'AT-unserialised' }), { status: 200 }),
    )
    const res = await refreshSession()
    expect(res).toEqual(ok('AT-unserialised'))
    expect(fetchSpy).toHaveBeenCalledOnce()
  })

  it('also recovers from an AbortError-named rejection (older Chromium)', async () => {
    locksRequest.mockRejectedValueOnce(new DOMException('aborted', 'AbortError'))
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ accessToken: 'AT-legacy-abort' }), { status: 200 }),
    )
    expect(await refreshSession()).toEqual(ok('AT-legacy-abort'))
  })

  it('a lock API that throws for any other reason stays transient, never a logout', async () => {
    locksRequest.mockRejectedValueOnce(new Error('SecurityError'))
    const res = await refreshSession()
    expect(res).toMatchObject({ status: 'transient', reason: 'lock_error' })
    expect(fetchSpy).not.toHaveBeenCalled()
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
    expect(res).toEqual(ok('AT-from-sibling'))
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
