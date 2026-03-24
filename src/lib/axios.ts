import axios, { type InternalAxiosRequestConfig } from 'axios'
import { toast } from 'sonner'
import { track } from './analytics'
import { getDeviceId } from './device-id'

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
  localStorage.removeItem('access_token')
  localStorage.removeItem('refresh_token')
  window.location.href = '/auth'
}

// Attach access token + device ID to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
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
        const refreshToken = localStorage.getItem('refresh_token')
        if (!refreshToken) {
          const noTokenError = new Error('No refresh token')
          processQueue(noTokenError, null)
          forceLogout()
          return Promise.reject(noTokenError)
        }

        const { data } = await axios.post(`${API_BASE}/api/v1/auth/refresh`, {
          refreshToken,
          deviceId: getDeviceId(),
        })

        const payload = data?.data
        if (!payload?.accessToken || !payload?.refreshToken) {
          throw new Error('Invalid refresh response')
        }

        localStorage.setItem('access_token', payload.accessToken)
        localStorage.setItem('refresh_token', payload.refreshToken)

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
