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
  useAuthStore.getState().logout() // logout() calls destroySession() internally
  // Don't hard-redirect to /auth — let the page handle auth state.
  // Protected pages show AuthSheet via useRequireAuth; public pages stay put.
}

// Attach access token + device ID to every request
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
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
      toast.error('Слишком много попыток. Подождите минуту')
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
