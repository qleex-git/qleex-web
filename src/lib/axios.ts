import axios from 'axios'
import { toast } from 'sonner'
import { track } from './analytics'
import { getDeviceId } from './device-id'

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080'

export const api = axios.create({
  baseURL: `${API_BASE}/api/v1`,
  headers: { 'Content-Type': 'application/json' },
})

// Attach access token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// On 401 — try to refresh, then retry once
// On 429 — show rate-limit toast
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config

    // Rate limit — show user-friendly message, don't retry
    if (error.response?.status === 429) {
      toast.error('Слишком много попыток. Подождите минуту')
      return Promise.reject(error)
    }

    if (error.response?.status === 401 && !original._retry) {
      original._retry = true
      try {
        const refreshToken = localStorage.getItem('refresh_token')
        if (!refreshToken) throw new Error('No refresh token')

        const { data } = await axios.post(`${API_BASE}/api/v1/auth/refresh`, {
          refreshToken,
          deviceId: getDeviceId(),
        })
        const { accessToken, refreshToken: newRefresh } = data.data
        localStorage.setItem('access_token', accessToken)
        localStorage.setItem('refresh_token', newRefresh)

        original.headers.Authorization = `Bearer ${accessToken}`
        return api(original)
      } catch {
        localStorage.removeItem('access_token')
        localStorage.removeItem('refresh_token')
        window.location.href = '/auth'
      }
    }
    if (error.response) {
      track('api_error', {
        status: error.response.status,
        url: error.config?.url,
        method: error.config?.method,
      })
    }
    return Promise.reject(error)
  }
)
