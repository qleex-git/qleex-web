import { getDeviceId } from './device-id'

/**
 * Auth Session helpers — manage refresh token in HttpOnly cookie via Next.js API routes.
 * Access token stays in-memory only (Zustand, no localStorage).
 */

/** Store refresh token in HttpOnly cookie. Call after successful auth. */
export async function createSession(refreshToken: string): Promise<void> {
  await fetch('/api/auth/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  })
}

/**
 * Module-level in-flight promise — dedupes concurrent refresh callers so the
 * one-time-use RT-rotation contract on the backend isn't violated.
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
 * RT rotates ONCE, no race. Same pattern used by Stripe / Auth0 / Firebase
 * SDKs.
 */
let inflightRefresh: Promise<{ accessToken: string } | null> | null = null

/** Exchange RT cookie for a new access token. Returns null if no session.
 *  The rotated refresh token lives only in the HttpOnly cookie — the server
 *  deliberately omits it from the JSON body, so the client never holds it.
 *
 *  Concurrent callers share the same in-flight request — see `inflightRefresh`.
 *
 *  NOT declared `async` deliberately: an async function ALWAYS returns a NEW
 *  Promise even when you `return existingPromise`, which would defeat the
 *  ref-equality dedup. Returning the cached promise directly preserves
 *  identity so `Promise.all([refreshSession(), refreshSession()])` resolves
 *  off a single fetch.
 */
export function refreshSession(): Promise<{ accessToken: string } | null> {
  if (inflightRefresh) return inflightRefresh
  inflightRefresh = (async () => {
    try {
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId: getDeviceId() }),
      })
      if (!res.ok) return null
      const data = await res.json()
      if (!data.accessToken) return null
      return { accessToken: data.accessToken }
    } catch {
      return null
    } finally {
      // Release the slot AFTER the promise settles so the next refresh
      // attempt (e.g. when the new AT also expires later in the session)
      // starts cleanly. Concurrent callers that joined during this window
      // already received our result via the shared promise.
      inflightRefresh = null
    }
  })()
  return inflightRefresh
}

/** Test-only escape hatch — vitest sometimes leaks state between cases.
 *  Production code never calls this. */
export function __resetRefreshDedup(): void {
  inflightRefresh = null
}

/** Clear RT cookie. Call on logout. */
export async function destroySession(): Promise<void> {
  try {
    await fetch('/api/auth/logout', { method: 'POST' })
  } catch {
    // Best-effort — cookie has Max-Age, will expire anyway
  }
}
