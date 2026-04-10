import axios, { type InternalAxiosRequestConfig } from 'axios'
import { toast } from 'sonner'
import { track } from './analytics'
import { getDeviceId } from './device-id'
import { useAuthStore } from '@/stores/auth'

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
  useAuthStore.getState().logout()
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

// On 401 — single-flight refresh, then retry
// On 429 — show rate-limit toast
api.interceptors.response.use(
  (res) => res,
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
        const refreshToken = useAuthStore.getState().refreshToken
        if (!refreshToken) {
          processQueue(error, null)
          forceLogout()
          return Promise.reject(error)
        }

        const { data } = await axios.post(`${API_BASE}/api/v1/auth/refresh`, {
          refreshToken,
          deviceId: getDeviceId(),
        })

        const payload = data?.data
        if (!payload?.accessToken || !payload?.refreshToken) {
          throw new Error('Invalid refresh response')
        }

        useAuthStore.getState().setTokens(payload.accessToken, payload.refreshToken)

        processQueue(null, payload.accessToken)
        original.headers = original.headers ?? {}
        original.headers.Authorization = `Bearer ${payload.accessToken}`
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
      error.code !== 'ERR_CANCELED' &&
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
