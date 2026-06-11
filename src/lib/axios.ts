import axios, { type InternalAxiosRequestConfig } from 'axios'
import { toast } from 'sonner'
import { track } from './analytics'
import { getDeviceId } from './device-id'
import { refreshSession } from './auth-session'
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

function forceLogout() {
  // During bootstrap the Providers silent-refresh is the SINGLE terminal authority
  // that decides authenticated-vs-anonymous. A transient 401 from a request that
  // raced the refresh must NOT pre-empt it (that's the double-logout race), so
  // defer — Providers will logout if the bootstrap itself fails.
  if (useAuthStore.getState().sessionStatus === 'bootstrapping') return
  track('auth_force_logout', {}) // SLI: should be ~0 once the F5 race is fixed
  useAuthStore.getState().logout() // logout() calls destroySession() internally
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
    try {
      const result = await refreshSession()
      if (result) {
        useAuthStore.getState().setAccessToken(result.accessToken)
        token = result.accessToken
      } else {
        token = useAuthStore.getState().accessToken
      }
    } catch {
      // refreshSession is contracted to resolve null (never throw). If a future
      // regression throws, don't reject the request from the interceptor — let it
      // proceed; a 401 is then handled by the response interceptor.
      token = useAuthStore.getState().accessToken
    }
    // Still no token for an authed path → the session is dead (refresh returned
    // null, or the circuit breaker is open). Firing the request TOKENLESS yields
    // a 401 — or, under the master dashboard's 5-query fan-out, a 429 storm
    // (RATE_LIMITED). 429 does NOT trigger forceLogout (only the 401 branch does),
    // so the page keeps remounting and re-firing the tokenless queries forever
    // (~21 req/s observed in a prod HAR). Abort this request and log out ONCE
    // instead of contributing to the storm. forceLogout() self-defers during
    // bootstrap, so the on-load silent refresh stays the single terminal authority.
    if (!token) {
      // During bootstrap the silent refresh may still restore the session. A
      // CanceledError here would be permanently dropped by React Query (isCancel →
      // no retry), stranding the query even after bootstrap succeeds. Reject with a
      // RETRYABLE error instead so it re-issues once the token lands. (forceLogout
      // self-defers during bootstrap anyway, so skip it.)
      if (useAuthStore.getState().sessionStatus === 'bootstrapping') {
        return Promise.reject(new Error('bootstrapping: access token not ready'))
      }
      forceLogout()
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
        if (!result) {
          processQueue(error, null)
          forceLogout()
          return Promise.reject(error)
        }

        useAuthStore.getState().setAccessToken(result.accessToken)

        processQueue(null, result.accessToken)
        original.headers = original.headers ?? {}
        original.headers.Authorization = `Bearer ${result.accessToken}`
        return api(original)
      } catch (refreshError) {
        processQueue(refreshError, null)
        forceLogout()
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
