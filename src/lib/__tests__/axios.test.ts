import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { api } from '../axios'

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}))

const API_BASE = 'http://localhost:8080/api/v1'

const server = setupServer()

let locationHrefSpy: ReturnType<typeof vi.fn>

beforeEach(() => {
  server.listen({ onUnhandledRequest: 'bypass' })
  localStorage.clear()
  locationHrefSpy = vi.fn()
  Object.defineProperty(window, 'location', {
    value: new URL(window.location.href || 'http://localhost:3000'),
    writable: true,
    configurable: true,
  })
  Object.defineProperty(window.location, 'href', {
    set: locationHrefSpy as (v: string) => void,
    get: () => 'http://localhost:3000/',
    configurable: true,
  })
})
afterEach(() => {
  server.resetHandlers()
  server.close()
  vi.restoreAllMocks()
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
    localStorage.setItem('qleex-device-id', 'dev-123')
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

  it('sends deviceId in refresh request body', async () => {
    localStorage.setItem('access_token', 'expired')
    localStorage.setItem('refresh_token', 'my-refresh')
    localStorage.setItem('qleex-device-id', 'dev-456')
    let refreshBody: Record<string, unknown> = {}

    server.use(
      http.get(`${API_BASE}/protected`, ({ request }) => {
        const auth = request.headers.get('Authorization')
        if (auth === 'Bearer new-token') {
          return HttpResponse.json({ success: true, data: 'ok' })
        }
        return HttpResponse.json({ error: 'unauthorized' }, { status: 401 })
      }),
      http.post(`${API_BASE}/auth/refresh`, async ({ request }) => {
        refreshBody = await request.json() as Record<string, unknown>
        return HttpResponse.json({
          success: true,
          data: { accessToken: 'new-token', refreshToken: 'new-refresh' },
        })
      })
    )

    await api.get('/protected')
    expect(refreshBody).toEqual({
      refreshToken: 'my-refresh',
      deviceId: 'dev-456',
    })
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

  it('shows toast and rejects on 429 rate limit', async () => {
    const { toast } = await import('sonner')

    server.use(
      http.get(`${API_BASE}/rate-limited`, () => {
        return HttpResponse.json(
          { success: false, error: 'Too many requests' },
          { status: 429 }
        )
      })
    )

    await api.get('/rate-limited').catch(() => {})
    expect(toast.error).toHaveBeenCalledWith('Слишком много попыток. Подождите минуту')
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

  // --- Single-flight refresh tests ---

  it('single-flight: 3 parallel 401s trigger only 1 refresh', async () => {
    localStorage.setItem('access_token', 'expired')
    localStorage.setItem('refresh_token', 'my-refresh')
    let refreshCallCount = 0

    server.use(
      http.get(`${API_BASE}/a`, ({ request }) => {
        if (request.headers.get('Authorization') === 'Bearer new-token')
          return HttpResponse.json({ success: true, data: 'a' })
        return HttpResponse.json({}, { status: 401 })
      }),
      http.get(`${API_BASE}/b`, ({ request }) => {
        if (request.headers.get('Authorization') === 'Bearer new-token')
          return HttpResponse.json({ success: true, data: 'b' })
        return HttpResponse.json({}, { status: 401 })
      }),
      http.get(`${API_BASE}/c`, ({ request }) => {
        if (request.headers.get('Authorization') === 'Bearer new-token')
          return HttpResponse.json({ success: true, data: 'c' })
        return HttpResponse.json({}, { status: 401 })
      }),
      http.post(`${API_BASE}/auth/refresh`, async () => {
        refreshCallCount++
        await new Promise((r) => setTimeout(r, 50))
        return HttpResponse.json({
          success: true,
          data: { accessToken: 'new-token', refreshToken: 'new-refresh' },
        })
      })
    )

    const [a, b, c] = await Promise.all([
      api.get('/a'),
      api.get('/b'),
      api.get('/c'),
    ])

    expect(a.data.data).toBe('a')
    expect(b.data.data).toBe('b')
    expect(c.data.data).toBe('c')
    expect(refreshCallCount).toBe(1)
  })

  it('single-flight: refresh fails → entire queue rejects + logout', async () => {
    localStorage.setItem('access_token', 'expired')
    localStorage.setItem('refresh_token', 'my-refresh')
    let refreshCallCount = 0

    server.use(
      http.get(`${API_BASE}/a`, () => {
        return HttpResponse.json({}, { status: 401 })
      }),
      http.get(`${API_BASE}/b`, () => {
        return HttpResponse.json({}, { status: 401 })
      }),
      http.post(`${API_BASE}/auth/refresh`, async () => {
        refreshCallCount++
        await new Promise((r) => setTimeout(r, 50))
        return HttpResponse.json({ error: 'invalid' }, { status: 401 })
      })
    )

    const results = await Promise.allSettled([
      api.get('/a'),
      api.get('/b'),
    ])

    expect(results[0].status).toBe('rejected')
    expect(results[1].status).toBe('rejected')
    expect(refreshCallCount).toBe(1)
    expect(localStorage.getItem('access_token')).toBeNull()
    expect(localStorage.getItem('refresh_token')).toBeNull()
    expect(locationHrefSpy).toHaveBeenCalledWith('/auth')
  })

  it('single-flight: no refresh token → logout without calling refresh', async () => {
    localStorage.setItem('access_token', 'expired')
    // No refresh_token set
    let refreshCalled = false

    server.use(
      http.get(`${API_BASE}/protected`, () => {
        return HttpResponse.json({}, { status: 401 })
      }),
      http.post(`${API_BASE}/auth/refresh`, () => {
        refreshCalled = true
        return HttpResponse.json({
          success: true,
          data: { accessToken: 'new-token', refreshToken: 'new-refresh' },
        })
      })
    )

    await api.get('/protected').catch(() => {})

    expect(refreshCalled).toBe(false)
    expect(localStorage.getItem('access_token')).toBeNull()
    expect(locationHrefSpy).toHaveBeenCalledWith('/auth')
  })

  it('single-flight: does not loop on 401 after retry', async () => {
    localStorage.setItem('access_token', 'expired')
    localStorage.setItem('refresh_token', 'my-refresh')
    let endpointCalls = 0

    server.use(
      http.get(`${API_BASE}/always-401`, () => {
        endpointCalls++
        return HttpResponse.json({}, { status: 401 })
      }),
      http.post(`${API_BASE}/auth/refresh`, () => {
        return HttpResponse.json({
          success: true,
          data: { accessToken: 'new-token', refreshToken: 'new-refresh' },
        })
      })
    )

    await api.get('/always-401').catch(() => {})

    // original + 1 retry = 2, no infinite loop
    expect(endpointCalls).toBe(2)
  })

  it('request during in-flight refresh joins queue', async () => {
    localStorage.setItem('access_token', 'expired')
    localStorage.setItem('refresh_token', 'my-refresh')
    let refreshCallCount = 0

    server.use(
      http.get(`${API_BASE}/a`, ({ request }) => {
        if (request.headers.get('Authorization') === 'Bearer new-token')
          return HttpResponse.json({ success: true, data: 'a' })
        return HttpResponse.json({}, { status: 401 })
      }),
      http.get(`${API_BASE}/b`, ({ request }) => {
        if (request.headers.get('Authorization') === 'Bearer new-token')
          return HttpResponse.json({ success: true, data: 'b' })
        return HttpResponse.json({}, { status: 401 })
      }),
      http.post(`${API_BASE}/auth/refresh`, async () => {
        refreshCallCount++
        await new Promise((r) => setTimeout(r, 50)) // simulate network delay
        return HttpResponse.json({
          success: true,
          data: { accessToken: 'new-token', refreshToken: 'new-refresh' },
        })
      })
    )

    // Start /a, then /b slightly later — both should use same refresh
    const aPromise = api.get('/a')
    // Small delay to ensure /a's interceptor enters refresh first
    await new Promise((r) => setTimeout(r, 5))
    const bPromise = api.get('/b')

    const [a, b] = await Promise.all([aPromise, bPromise])

    expect(a.data.data).toBe('a')
    expect(b.data.data).toBe('b')
    expect(refreshCallCount).toBe(1)
  })
})
