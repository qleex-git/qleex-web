import axios, { type InternalAxiosRequestConfig } from 'axios'
import { toast } from 'sonner'
import { track } from './analytics'
import { getDeviceId } from './device-id'
import { refreshSession, type RefreshOutcome } from './auth-session'
import { useAuthStore } from '@/stores/auth'
import { ApiError } from './api-error'

// Type-safe _retry flag on config
declare module 'axios' {
  interface InternalAxiosRequestConfig {
    _retry?: boolean
  }
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080'

export const api = axios.create({
  baseURL: `${API_BASE}/api/v1`,
  headers: { 'Content-Type': 'application/json' },
})

// --- Single-flight token refresh ---
// When multiple requests hit 401 simultaneously, only one refresh runs.
// Others wait in the queue and retry with the new token.

let isRefreshing = false
let failedQueue: Array<{
  resolve: (token: string) => void
  reject: (error: unknown) => void
}> = []

function processQueue(error: unknown | null, token: string | null) {
  failedQueue.forEach(({ resolve, reject }) => {
    if (token !== null) resolve(token)
    else reject(error)
  })
  failedQueue = []
}

function forceLogout(reason?: string) {
  // During bootstrap the Providers silent-refresh is the SINGLE terminal authority
  // that decides authenticated-vs-anonymous. A transient 401 from a request that
  // raced the refresh must NOT pre-empt it (that's the double-logout race), so
  // defer — Providers will logout if the bootstrap itself fails.
  // NOTE: `degraded` is intentionally NOT deferred here — forceLogout is only
  // reached on a DEFINITIVE refresh outcome (the RT is dead), which legitimately
  // ends the session even mid-recovery. (The recovery loop itself calls logout()
  // directly on definitive, not forceLogout.)
  if (useAuthStore.getState().sessionStatus === 'bootstrapping') return
  // High-signal termination event (reason + surface) so the reload-logout is
  // self-explaining. SLI: should be ~0 once the reload race is fixed.
  track('auth_session_terminated', {
    trigger: 'axios_force_logout',
    reason: reason ?? 'unknown',
    surface: typeof location !== 'undefined' ? location.hostname : 'ssr',
  })
  // `surface_mismatch` = the RT is alive on ANOTHER surface. End the session locally
  // so this surface shows its login form, but leave the cookie — destroySession()
  // expires every historical `qleex_rt` scope (incl. the legacy `.qleex.com`-shared
  // one), which would sign the user out everywhere.
  useAuthStore.getState().logout({ keepCookie: reason === 'surface_mismatch' })
  // Don't hard-redirect to /auth — let the page handle auth state.
  // Protected pages show AuthSheet via useRequireAuth; public pages stay put.
}

// Authed endpoints carry the bearer; public / auth-BFF endpoints are anonymous.
// `api` baseURL is `${API_BASE}/api/v1`, so config.url is e.g. `/app/me`,
// `/public/masters`, `/auth/...`. The /api/auth/* BFF is NOT this instance
// (it's fetched directly in auth-session.ts), so it never reaches here.
function isAuthedPath(url?: string): boolean {
  if (!url) return false
  // Never gate on (or attach a bearer to) an absolute/cross-origin URL. No call
  // site passes one to this instance today; this is a defensive guard.
  if (url.includes('://')) return false
  const p = url.replace(/^\/+/, '')
  return !(p.startsWith('public/') || p.startsWith('auth/'))
}

// Attach access token + device ID to every request.
//
// Bootstrap gate (defense-in-depth): on F5 the access token is gone (memory-only)
// but a persisted user remains, so the on-load silent refresh is in flight. For
// AUTHED endpoints, AWAIT the (deduped) refresh BEFORE sending so the request
// never goes out tokenless → 401 → forceLogout — the exact F5 cascade. Public /
// anon requests are never blocked. refreshSession() shares Providers' in-flight
// refresh (inflightRefresh + Web Lock), so this adds at most one round-trip/load.
api.interceptors.request.use(async (config) => {
  const store = useAuthStore.getState()
  let token = store.accessToken
  if (!token && store.user && isAuthedPath(config.url)) {
    let outcome: RefreshOutcome | null = null
    try {
      outcome = await refreshSession()
      if (outcome.status === 'ok') {
        useAuthStore.getState().setAccessToken(outcome.accessToken)
        token = outcome.accessToken
      } else {
        token = useAuthStore.getState().accessToken
      }
    } catch {
      // refreshSession is contracted not to throw. If a future regression throws,
      // treat it as transient — don't force a logout from here; let the request
      // proceed and a 401 is then handled by the response interceptor.
      token = useAuthStore.getState().accessToken
    }
    // Still no token for an authed path. Only a DEFINITIVE refresh failure (the
    // backend says the RT is dead) may log out. A TRANSIENT failure (backend 5xx /
    // network / timeout / rate-limit / circuit-open), or the `bootstrapping` /
    // `degraded` states, reject with a RETRYABLE error so React Query re-issues
    // once the session self-heals — firing tokenless or forcing a logout here was
    // the reload/transient logout bug. A CanceledError (isCancel → no retry) is
    // used ONLY for a definitive death so the dead query isn't retried.
    if (!token) {
      const status = useAuthStore.getState().sessionStatus
      const isTransient = outcome?.status === 'transient'
      if (status === 'bootstrapping' || status === 'degraded' || isTransient) {
        return Promise.reject(new Error('session not ready: access token pending'))
      }
      // Pass the refresh outcome's own reason through when we have one: a
      // `surface_mismatch` must keep the cookie here too, otherwise this gate
      // undoes it and signs the user out on the surface where the RT is still
      // valid — the exact regression the keepCookie contract exists to prevent.
      forceLogout(
        (outcome && outcome.status !== 'ok' ? outcome.reason : undefined) ?? 'gate_no_token',
      )
      return Promise.reject(
        new axios.CanceledError('session-expired: no token for authed request')
      )
    }
  }
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  const deviceId = getDeviceId()
  if (deviceId) {
    config.headers['X-Device-Id'] = deviceId
  }
  return config
})

// F10 — Envelope guard. When enabled, a 2xx response carrying
// `{success: false}` (backend's ApiResponse shape on business-rule failures)
// is rethrown as an `ApiError` so the calling code can `catch` it uniformly
// with network failures. Behind a feature flag so callsite migration can
// land incrementally without breaking the 73 `.data!` queryFn patterns —
// once all explicit `r.data.success === false` checks have been converted
// to try/catch, the flag flips on permanently.
const ENVELOPE_GUARD = process.env.NEXT_PUBLIC_ENVELOPE_GUARD_ENABLED === 'true'

// On 401 — single-flight refresh, then retry
// On 429 — show rate-limit toast
// On 2xx + {success:false} (when ENVELOPE_GUARD=true) — throw ApiError
api.interceptors.response.use(
  (res) => {
    if (!ENVELOPE_GUARD) return res
    const body = res.data as {
      success?: boolean
      message?: string | null
      errorCode?: string | null
      details?: Record<string, unknown> | null
    } | undefined
    if (body && typeof body === 'object' && 'success' in body && body.success === false) {
      throw new ApiError({
        message: body.message,
        errorCode: body.errorCode,
        status: res.status,
        details: body.details,
      })
    }
    return res
  },
  async (error) => {
    const original: InternalAxiosRequestConfig | undefined = error.config

    // Rate limit — show user-friendly message, don't retry
    if (error.response?.status === 429) {
      // Fixed id → sonner dedupes: a storm of 429s shows ONE toast, not dozens.
      toast.error('Слишком много попыток. Подождите минуту', { id: 'rate-limit-429' })
      return Promise.reject(error)
    }

    if (error.response?.status === 401 && original && !original._retry) {
      original._retry = true

      // If refresh is already in-flight, queue this request
      if (isRefreshing) {
        return new Promise<string>((resolve, reject) => {
          failedQueue.push({ resolve, reject })
        }).then((token) => {
          original.headers = original.headers ?? {}
          original.headers.Authorization = `Bearer ${token}`
          return api(original)
        })
      }

      isRefreshing = true
      try {
        // Refresh via server-side route — RT is in HttpOnly cookie
        const result = await refreshSession()
        if (result.status === 'ok') {
          useAuthStore.getState().setAccessToken(result.accessToken)
          processQueue(null, result.accessToken)
          original.headers = original.headers ?? {}
          original.headers.Authorization = `Bearer ${result.accessToken}`
          return api(original)
        }
        // Not ok. A DEFINITIVE failure (RT dead) logs out; a TRANSIENT one keeps
        // the session — reject so React Query retries once it self-heals, but do
        // NOT forceLogout (that would delete the still-valid RT cookie).
        processQueue(error, null)
        if (result.status === 'definitive') forceLogout(result.reason ?? 'definitive')
        return Promise.reject(error)
      } catch (refreshError) {
        // Contracted not to throw; if it does, treat as transient (no logout).
        processQueue(refreshError, null)
        return Promise.reject(refreshError)
      } finally {
        isRefreshing = false
      }
    }

    if (error.response) {
      track('api_error', {
        status: error.response.status,
        url: error.config?.url,
        method: error.config?.method,
      })
    } else if (
      error.code === 'ERR_NETWORK' &&
      !axios.isCancel(error)
    ) {
      track('network_error', {
        url: error.config?.url,
        method: error.config?.method,
      })
    }
    return Promise.reject(error)
  }
)
