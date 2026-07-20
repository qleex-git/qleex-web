import { getDeviceId } from './device-id'

/**
 * Auth Session helpers — manage refresh token in HttpOnly cookie via Next.js API routes.
 * Access token stays in-memory only (Zustand, no localStorage).
 */

/** Store refresh token in HttpOnly cookie. Call after successful auth.
 *
 *  Robustness matters here: the caller has ALREADY consumed a one-time OTP /
 *  magic-link to get this RT, so if the cookie write silently fails the user is
 *  stranded (a retry re-sends the spent code → "код неверный"). We therefore
 *  (a) check `res.ok` — a 5xx was previously swallowed as success, leaving no
 *  cookie and a forced logout on the next reload — and (b) retry once on a
 *  transient network/5xx blip. A 4xx (malformed RT) won't heal on retry, so we
 *  fail fast. On persistent failure we throw so the caller surfaces it. */
export async function createSession(refreshToken: string): Promise<void> {
  let lastErr: unknown = new Error('createSession failed')
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      })
      if (res.ok) return
      if (res.status >= 400 && res.status < 500) {
        throw new Error(`createSession failed: ${res.status}`)
      }
      lastErr = new Error(`createSession failed: ${res.status}`)
    } catch (err) {
      lastErr = err
    }
    if (attempt === 0) await new Promise((r) => setTimeout(r, 200))
  }
  throw lastErr instanceof Error ? lastErr : new Error('createSession failed')
}

/**
 * Outcome of a refresh attempt. The transient/definitive split is the heart of
 * the reload-logout fix: only a DEFINITIVE failure (the backend says the RT is
 * dead) may log the user out / delete the cookie. A TRANSIENT failure (backend
 * 5xx / unreachable / network / timeout / rate-limit / circuit-open) keeps the
 * session intact and is recovered by callers (backoff + on online/visible).
 */
export type RefreshOutcome =
  | { status: 'ok'; accessToken: string }
  // `reason` is a diagnostic breadcrumb (BFF reason code / client short-circuit
  // label). It NEVER changes control flow — only `status` decides keep-vs-logout —
  // but it is carried into telemetry so a session-termination is self-explaining.
  | { status: 'transient'; reason?: string }
  | { status: 'definitive'; reason?: string }

// --- Cross-tab refresh coordination -----------------------------------------
//
// The access token lives in-memory per tab; the refresh token is a single
// HttpOnly cookie (`qleex_rt`) shared by every tab. The backend ROTATES the RT
// on each refresh AND performs reuse-detection with full family revocation
// (RFC 6749 §10.4 — see backend AuthService.refresh): replaying an already-
// rotated RT deletes ALL of the user's refresh tokens and blocklists every
// outstanding access token.
//
// So two tabs refreshing concurrently (the classic "reload both tabs" action)
// is catastrophic: tab A rotates the RT, tab B replays the now-used RT → the
// whole session family is revoked on every device. The per-tab `inflightRefresh`
// dedup below does NOT help across tabs.
//
// We serialize refresh across tabs with the Web Locks API: only the lock holder
// hits `/api/auth/refresh`. Followers wait, then either reuse the AT the leader
// broadcast (preferred) or refresh with the already-rotated cookie (still safe,
// just one extra rotation). A BroadcastChannel propagates the fresh AT so
// sibling tabs can skip a redundant rotation and keep their in-memory AT in sync.
// (Industry pattern: Supabase gotrue-js #213, Keycloak #14122, better-auth #8512.)

const REFRESH_LOCK = 'qleex-auth-refresh'
const CHANNEL_NAME = 'qleex-auth'
// A broadcast AT is "fresh enough" to reuse instead of refreshing again — well
// under the access-token TTL, just long enough to cover sibling tabs that
// queued a refresh moments before the leader finished.
const BROADCAST_FRESH_MS = 10_000
// Bound the refresh fetch. Without it, a stalled connection (socket accepted,
// no bytes) would hang inside the Web Lock — pinning the lock AND the store's
// `refreshing` flag forever, so every tab waits and the login prompt never
// appears. On timeout the fetch aborts → we treat it as a failed refresh.
const REFRESH_TIMEOUT_MS = 15_000
// Bound the WAIT FOR THE LOCK too. REFRESH_TIMEOUT_MS only bounds the fetch;
// `navigator.locks.request` itself waits forever, and a holder that dies without
// releasing (crashed tab, browser bug, a hung task in another document) leaves
// every other tab queued indefinitely — `refreshing` stays true, layouts render
// null, the user sees a white screen and hard-reloads, which is how this whole
// class of bug is reported. Supabase hit exactly this: gotrue-js #1594 / #2111.
// Slightly above the fetch bound so a legitimately slow holder still wins the
// race; past it we give up on serialisation and refresh unserialised. Worst case
// that costs one extra rotation, which the backend's grace window absorbs.
const LOCK_WAIT_TIMEOUT_MS = 20_000

function refreshTimeoutSignal(): AbortSignal | undefined {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return AbortSignal.timeout(REFRESH_TIMEOUT_MS)
  }
  return undefined
}

// Evaluated at call time (not module load) so tests can stub the globals.
function locksAvailable(): boolean {
  return typeof navigator !== 'undefined' && 'locks' in navigator && !!navigator.locks
}
function broadcastAvailable(): boolean {
  return typeof BroadcastChannel !== 'undefined'
}

let channel: BroadcastChannel | null = null
let lastBroadcast: { accessToken: string; at: number } | null = null
const tokenListeners = new Set<(accessToken: string) => void>()

function getChannel(): BroadcastChannel | null {
  if (!broadcastAvailable()) return null
  if (!channel) {
    channel = new BroadcastChannel(CHANNEL_NAME)
    // Note: a BroadcastChannel does NOT receive its own posts, so this fires
    // only for OTHER tabs' refreshes — exactly what we want for the dedup
    // short-circuit and for keeping sibling tabs in sync.
    channel.onmessage = (e: MessageEvent) => {
      const msg = e.data as { type?: string; accessToken?: unknown } | null
      if (msg?.type === 'token' && typeof msg.accessToken === 'string') {
        const accessToken = msg.accessToken
        lastBroadcast = { accessToken, at: Date.now() }
        tokenListeners.forEach((cb) => cb(accessToken))
      }
    }
  }
  return channel
}

/**
 * Register a callback invoked when ANOTHER tab refreshes and broadcasts a new
 * access token. Returns an unsubscribe fn. Used by Providers to keep this tab's
 * in-memory AT in sync without performing its own refresh.
 */
export function subscribeToTokenBroadcast(cb: (accessToken: string) => void): () => void {
  getChannel() // ensure the channel + onmessage handler are wired
  tokenListeners.add(cb)
  return () => {
    tokenListeners.delete(cb)
  }
}

function broadcastToken(accessToken: string): void {
  getChannel()?.postMessage({ type: 'token', accessToken })
}

/**
 * Module-level in-flight promise — dedupes concurrent refresh callers WITHIN a
 * tab so the one-time-use RT-rotation contract on the backend isn't violated.
 *
 * Without this, the common page-reload race is:
 *   1. Providers' silent-refresh useEffect fires `refreshSession()` (call A).
 *   2. React Query whoami refetches → 401 → axios 401-interceptor fires
 *      `refreshSession()` (call B) in parallel.
 *   3. Call A succeeds, backend rotates the RT, browser receives Set-Cookie.
 *   4. Call B's request was already in flight with the OLD RT — backend
 *      rejects (one-time use), responds 401. axios interceptor calls
 *      forceLogout() → user is wiped → reload "loses" auth.
 *
 * Dedupe makes both callers await the same fetch — backend sees ONE refresh,
 * RT rotates ONCE, no race. The Web Lock above extends the same guarantee
 * ACROSS tabs.
 */
let inflightRefresh: Promise<RefreshOutcome> | null = null

// Circuit breaker — without it, a backend blip can start a self-sustaining storm:
// queries 401 → refresh → fails → forceLogout → redirect → remount → queries 401
// → … hammering /api/auth/refresh many times/sec. After N consecutive DEFINITIVE
// failures we OPEN the circuit for a cooldown: refreshSession returns `transient`
// WITHOUT hitting the network, so the caller backs off instead of looping. A
// single success resets it. ONLY definitive failures count — a transient blip
// must never trip the breaker into logging out a still-valid session.
let consecutiveRefreshFailures = 0
let circuitOpenUntil = 0
const REFRESH_FAILURE_THRESHOLD = 4
const CIRCUIT_COOLDOWN_MS = 20_000

async function doRefreshFetch(): Promise<RefreshOutcome> {
  // A sibling tab may have refreshed microseconds ago and broadcast its AT.
  // Reuse it instead of replaying the (now-rotated) RT, which would trip the
  // backend's reuse-detection and revoke the whole session family.
  if (lastBroadcast && Date.now() - lastBroadcast.at < BROADCAST_FRESH_MS) {
    return { status: 'ok', accessToken: lastBroadcast.accessToken }
  }
  // Retry ONCE, and only for the benign same-device rotation race (multi-tab /
  // network retry): the RT just presented was rotated by the winner, so it sits
  // inside the backend's reuse-GRACE window — the family is NOT revoked, the BFF
  // keeps the cookie and answers 401 `grace_retry`. The shared HttpOnly cookie has
  // meanwhile been rotated, so a second attempt sends the fresh RT and succeeds.
  // Bounded to one extra try (~150 ms) so a genuinely expired RT still resolves to
  // logout promptly.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId: getDeviceId() }),
        credentials: 'same-origin',
        signal: refreshTimeoutSignal(),
      })
      if (res.ok) {
        const data = await res.json()
        // 200 without a token = our own BFF/backend bug, NOT a dead session →
        // transient (don't nuke a valid session on a malformed success).
        if (!data.accessToken) return { status: 'transient', reason: 'malformed_ok' }
        broadcastToken(data.accessToken)
        return { status: 'ok', accessToken: data.accessToken }
      }
      // Capture the BFF's structured reason (best-effort; the body may be
      // non-JSON). It decides whether a retry can possibly help — `status` still
      // decides keep-vs-logout below.
      let reason: string | undefined
      try { reason = (await res.clone().json())?.reason } catch { /* non-JSON body */ }
      // Retry ONLY the grace race. The BFF returns 401 for three different
      // reasons and a second attempt sends the SAME cookie, so retrying
      // `no_cookie` (there is none) or `surface_mismatch` (the RT belongs to
      // another surface and always will) just burns 150 ms and a slot from the
      // per-IP refresh budget on every cold start.
      if (res.status === 401 && attempt === 0 && reason === 'grace_retry') {
        await new Promise((r) => setTimeout(r, 150))
        continue
      }
      // 401 (after the grace retry) / 403 = RT invalid/expired/revoked → definitive.
      if (res.status === 401 || res.status === 403) return { status: 'definitive', reason: reason ?? `http_${res.status}` }
      // 429 (BFF rate limit) / 503 (backend 5xx or unreachable, mapped by the BFF)
      // / any other 5xx = RT still valid → transient, keep the session.
      return { status: 'transient', reason: reason ?? `http_${res.status}` }
    } catch {
      // Network error / AbortSignal timeout → transient.
      return { status: 'transient', reason: 'network' }
    }
  }
  // Unreachable (attempt 1 never `continue`s) but TS needs a terminal return.
  // TRANSIENT on purpose: this function's contract is "log out only on a PROVEN
  // dead RT", so its unreachable default must not be the one outcome that ends a
  // session. If a future edit ever makes the loop fall through, the failure mode
  // is a retry, not a mass logout.
  return { status: 'transient', reason: 'loop_fallthrough' }
}

/**
 * `navigator.locks.request` with a bounded wait.
 *
 * The Web Lock serialises refresh across tabs, but the API has no timeout: if the
 * holder never releases (crashed tab, hung task), every other tab queues forever
 * and `refreshing` never clears. `signal` makes the request reject with an
 * AbortError instead — at which point serialisation is a nice-to-have we drop,
 * and we refresh unserialised rather than leave the user on a blank screen.
 */
async function requestWithLockTimeout(): Promise<RefreshOutcome> {
  if (typeof AbortSignal === 'undefined' || typeof AbortSignal.timeout !== 'function') {
    return navigator.locks.request(REFRESH_LOCK, doRefreshFetch)
  }
  try {
    return await navigator.locks.request(
      REFRESH_LOCK,
      { signal: AbortSignal.timeout(LOCK_WAIT_TIMEOUT_MS) },
      doRefreshFetch,
    )
  } catch (e) {
    // Only the WAIT can reject here — doRefreshFetch never throws (it maps every
    // failure to an outcome) — so this always means "never got the lock".
    // BOTH names matter: `AbortSignal.timeout()` aborts with a *TimeoutError*
    // DOMException and Web Locks rejects with the signal's abort reason, so a
    // check for AbortError alone never fires and this fallback would be dead
    // code. Older Chromium rejected with AbortError regardless of reason, hence
    // both. Anything else is a genuine bug; still transient, because a throwing
    // lock API is not evidence that the session is dead.
    const name = (e as Error)?.name
    if (name !== 'TimeoutError' && name !== 'AbortError') {
      return { status: 'transient', reason: 'lock_error' }
    }
    return doRefreshFetch()
  }
}

/** Exchange RT cookie for a new access token. Returns a {@link RefreshOutcome}:
 *  `ok` with the AT, `transient` (keep the session, retry), or `definitive`
 *  (RT is dead, log out). The rotated refresh token lives only in the HttpOnly
 *  cookie — the server deliberately omits it from the JSON body.
 *
 *  Concurrent callers share the same in-flight request — see `inflightRefresh`.
 *  Across tabs, the Web Lock serialises so only one tab refreshes at a time.
 *
 *  NOT declared `async` deliberately: an async function ALWAYS returns a NEW
 *  Promise even when you `return existingPromise`, which would defeat the
 *  ref-equality dedup. Returning the cached promise directly preserves
 *  identity so `Promise.all([refreshSession(), refreshSession()])` resolves
 *  off a single fetch.
 */
export function refreshSession(): Promise<RefreshOutcome> {
  if (inflightRefresh) return inflightRefresh
  // Circuit open → fail fast as TRANSIENT (no network, no logout) so a failing
  // session backs off instead of spinning a storm.
  if (Date.now() < circuitOpenUntil) return Promise.resolve({ status: 'transient', reason: 'circuit_open' })
  inflightRefresh = (async () => {
    try {
      const result = locksAvailable()
        // Serialize across tabs: only the lock holder hits the network.
        ? await requestWithLockTimeout()
        // Fallback (e.g. Safari < 15.4 without Web Locks): per-tab dedup only.
        : await doRefreshFetch()
      if (result.status === 'ok') {
        consecutiveRefreshFailures = 0
      } else if (result.status === 'definitive') {
        // Only definitive auth failures (401/403) trip the breaker; a transient
        // 429/5xx/network blip leaves the counter alone so the session rides it out.
        consecutiveRefreshFailures += 1
        if (consecutiveRefreshFailures >= REFRESH_FAILURE_THRESHOLD) {
          circuitOpenUntil = Date.now() + CIRCUIT_COOLDOWN_MS
          consecutiveRefreshFailures = 0
        }
      }
      return result
    } finally {
      // Release the slot AFTER the promise settles so the next refresh attempt
      // (e.g. when the new AT also expires later in the session) starts cleanly.
      inflightRefresh = null
    }
  })()
  return inflightRefresh
}

/** Test-only escape hatch — vitest sometimes leaks state between cases.
 *  Production code never calls this. */
export function __resetRefreshDedup(): void {
  inflightRefresh = null
  lastBroadcast = null
  tokenListeners.clear()
  channel?.close()
  channel = null
  // Reset the circuit-breaker globals too — otherwise a test that drives >=N
  // failed refreshes leaves circuitOpenUntil set, short-circuiting refreshSession
  // (Promise.resolve(null) without hitting the fetch mock) in later cases.
  consecutiveRefreshFailures = 0
  circuitOpenUntil = 0
}

/** End the session: the BFF route revokes it server-side (the refresh-token row
 *  is deleted, not just the cookie) and then clears every RT cookie scope. */
export async function destroySession(): Promise<void> {
  try {
    await fetch('/api/auth/logout', { method: 'POST' })
  } catch {
    // Best-effort — cookie has Max-Age, will expire anyway
  }
}
