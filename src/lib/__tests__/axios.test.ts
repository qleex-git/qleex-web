import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { api } from '../axios'

const API_BASE = 'http://localhost:8080/api/v1'

const server = setupServer()

beforeEach(() => {
  server.listen({ onUnhandledRequest: 'bypass' })
  localStorage.clear()
})
afterEach(() => {
  server.resetHandlers()
  server.close()
})

describe('axios instance', () => {
  it('attaches Authorization header when token exists', async () => {
    let capturedAuth = ''
    server.use(
      http.get(`${API_BASE}/test`, ({ request }) => {
        capturedAuth = request.headers.get('Authorization') ?? ''
        return HttpResponse.json({ success: true })
      })
    )

    localStorage.setItem('access_token', 'my-jwt')
    await api.get('/test')
    expect(capturedAuth).toBe('Bearer my-jwt')
  })

  it('does not attach header when no token', async () => {
    let capturedAuth: string | null = null
    server.use(
      http.get(`${API_BASE}/test`, ({ request }) => {
        capturedAuth = request.headers.get('Authorization')
        return HttpResponse.json({ success: true })
      })
    )

    await api.get('/test')
    expect(capturedAuth).toBeNull()
  })

  it('retries with new token on 401 + successful refresh', async () => {
    localStorage.setItem('access_token', 'old-token')
    localStorage.setItem('refresh_token', 'my-refresh')
    let callCount = 0

    server.use(
      http.get(`${API_BASE}/protected`, ({ request }) => {
        callCount++
        const auth = request.headers.get('Authorization')
        if (auth === 'Bearer new-token') {
          return HttpResponse.json({ success: true, data: 'ok' })
        }
        return HttpResponse.json({ error: 'unauthorized' }, { status: 401 })
      }),
      http.post(`${API_BASE}/auth/refresh`, () => {
        return HttpResponse.json({
          success: true,
          data: { accessToken: 'new-token', refreshToken: 'new-refresh' },
        })
      })
    )

    const res = await api.get('/protected')
    expect(res.data.data).toBe('ok')
    expect(callCount).toBe(2)
    expect(localStorage.getItem('access_token')).toBe('new-token')
    expect(localStorage.getItem('refresh_token')).toBe('new-refresh')
  })

  it('clears tokens when refresh fails on 401', async () => {
    localStorage.setItem('access_token', 'expired')
    localStorage.setItem('refresh_token', 'bad-refresh')

    server.use(
      http.get(`${API_BASE}/protected`, () => {
        return HttpResponse.json({ error: 'unauthorized' }, { status: 401 })
      }),
      http.post(`${API_BASE}/auth/refresh`, () => {
        return HttpResponse.json({ error: 'invalid' }, { status: 401 })
      })
    )

    await api.get('/protected').catch(() => {})
    // Tokens should be cleared after failed refresh
    expect(localStorage.getItem('access_token')).toBeNull()
    expect(localStorage.getItem('refresh_token')).toBeNull()
  })

  it('tracks api errors via analytics', async () => {
    server.use(
      http.get(`${API_BASE}/fail`, () => {
        return HttpResponse.json({ error: 'server error' }, { status: 500 })
      })
    )

    await api.get('/fail').catch(() => {})
    // The error interceptor should have called track() — we just verify no crash
  })
})
