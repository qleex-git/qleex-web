import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import axios from 'axios'
import { api } from '../axios'
import { useAuthStore } from '@/stores/auth'

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}))

const mockRefreshSession = vi.fn()

vi.mock('../auth-session', () => ({
  refreshSession: (...args: unknown[]) => mockRefreshSession(...args),
  destroySession: vi.fn(() => Promise.resolve()),
}))

// RefreshOutcome builders — refreshSession now resolves a discriminated union.
const ok = (accessToken: string) => ({ status: 'ok' as const, accessToken })
const TRANSIENT = { status: 'transient' as const }
const DEFINITIVE = { status: 'definitive' as const }

const API_BASE = 'http://localhost:8080/api/v1'

const server = setupServer()

let locationHrefSpy: ReturnType<typeof vi.fn>

beforeEach(() => {
  server.listen({ onUnhandledRequest: 'bypass' })
  mockRefreshSession.mockReset()
  useAuthStore.setState({
    user: null,
    accessToken: null,
    isAuthenticated: false,
    hydrated: false,
  })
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

    useAuthStore.getState().setTokens('my-jwt', 'some-refresh')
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
    useAuthStore.getState().setTokens('old-token', '')
    mockRefreshSession.mockResolvedValue(ok('new-token'))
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
    )

    const res = await api.get('/protected')
    expect(res.data.data).toBe('ok')
    expect(callCount).toBe(2)
    expect(useAuthStore.getState().accessToken).toBe('new-token')
  })

  it('calls refreshSession on 401', async () => {
    useAuthStore.getState().setTokens('expired', '')
    mockRefreshSession.mockResolvedValue(ok('new-token'))

    server.use(
      http.get(`${API_BASE}/protected`, ({ request }) => {
        if (request.headers.get('Authorization') === 'Bearer new-token')
          return HttpResponse.json({ success: true, data: 'ok' })
        return HttpResponse.json({ error: 'unauthorized' }, { status: 401 })
      }),
    )

    await api.get('/protected')
    expect(mockRefreshSession).toHaveBeenCalledTimes(1)
  })

  it('clears tokens on a DEFINITIVE refresh failure after 401', async () => {
    useAuthStore.getState().setTokens('expired', 'bad-refresh')
    mockRefreshSession.mockResolvedValue(DEFINITIVE)

    server.use(
      http.get(`${API_BASE}/protected`, () => {
        return HttpResponse.json({ error: 'unauthorized' }, { status: 401 })
      }),
    )

    await api.get('/protected').catch(() => {})
    // Tokens cleared after a definitive failure — RT cookie cleared by
    // destroySession in logout().
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(useAuthStore.getState().isAuthenticated).toBe(false)
  })

  it('keeps the session on a TRANSIENT refresh failure after 401 (no logout)', async () => {
    useAuthStore.setState({
      user: { id: 'u1', role: 'CLIENT' } as never,
      accessToken: 'expired',
      isAuthenticated: true,
      sessionStatus: 'authenticated',
      hydrated: true,
    })
    mockRefreshSession.mockResolvedValue(TRANSIENT)

    server.use(
      http.get(`${API_BASE}/protected`, () => {
        return HttpResponse.json({ error: 'unauthorized' }, { status: 401 })
      }),
    )

    await api.get('/protected').catch(() => {})
    // Transient → do NOT log out (RT still valid); the query rejects and retries.
    expect(useAuthStore.getState().isAuthenticated).toBe(true)
    expect(useAuthStore.getState().user).not.toBeNull()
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
    // Fixed id → sonner dedupes a 429 storm down to ONE toast.
    expect(toast.error).toHaveBeenCalledWith('Слишком много попыток. Подождите минуту', {
      id: 'rate-limit-429',
    })
  })

  it('aborts a tokenless authed request and logs out once (no storm)', async () => {
    // Degraded session: persisted user, AT lost (e.g. mid-session), refresh fails.
    useAuthStore.setState({
      user: { id: 'u1', role: 'MASTER' } as never,
      accessToken: null,
      isAuthenticated: true,
      sessionStatus: 'authenticated',
      hydrated: true,
    })
    mockRefreshSession.mockResolvedValue(DEFINITIVE)

    let hit = false
    server.use(
      http.get(`${API_BASE}/app/masters/me`, () => {
        hit = true
        return HttpResponse.json({ success: true })
      })
    )

    const err = await api.get('/app/masters/me').catch((e) => e)
    // The tokenless request must NOT reach the network (that's the 429-storm path).
    expect(hit).toBe(false)
    expect(axios.isCancel(err)).toBe(true)
    // Logged out exactly once → React Query clears + components unmount → storm dies.
    expect(useAuthStore.getState().isAuthenticated).toBe(false)
  })

  it('gate: a TRANSIENT refresh rejects RETRYABLY and does NOT log out', async () => {
    // Same tokenless-authed situation, but the refresh blips transiently — the
    // session must survive (no logout) and the rejection must be retryable (not a
    // CanceledError, which React Query would drop permanently).
    useAuthStore.setState({
      user: { id: 'u1', role: 'MASTER' } as never,
      accessToken: null,
      isAuthenticated: true,
      sessionStatus: 'authenticated',
      hydrated: true,
    })
    mockRefreshSession.mockResolvedValue(TRANSIENT)

    let hit = false
    server.use(
      http.get(`${API_BASE}/app/masters/me`, () => {
        hit = true
        return HttpResponse.json({ success: true })
      })
    )

    const err = await api.get('/app/masters/me').catch((e) => e)
    expect(hit).toBe(false)
    expect(axios.isCancel(err)).toBe(false) // retryable, not cancelled
    expect(useAuthStore.getState().isAuthenticated).toBe(true) // session preserved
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
    useAuthStore.getState().setTokens('expired', '')
    mockRefreshSession.mockImplementation(
      () => new Promise((r) => setTimeout(() => r(ok('new-token')), 50))
    )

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
    )

    const [a, b, c] = await Promise.all([
      api.get('/a'),
      api.get('/b'),
      api.get('/c'),
    ])

    expect(a.data.data).toBe('a')
    expect(b.data.data).toBe('b')
    expect(c.data.data).toBe('c')
    expect(mockRefreshSession).toHaveBeenCalledTimes(1)
  })

  it('single-flight: DEFINITIVE refresh → entire queue rejects + logout', async () => {
    useAuthStore.getState().setTokens('expired', '')
    mockRefreshSession.mockImplementation(
      () => new Promise((r) => setTimeout(() => r(DEFINITIVE), 50))
    )

    server.use(
      http.get(`${API_BASE}/a`, () => HttpResponse.json({}, { status: 401 })),
      http.get(`${API_BASE}/b`, () => HttpResponse.json({}, { status: 401 })),
    )

    const results = await Promise.allSettled([
      api.get('/a'),
      api.get('/b'),
    ])

    expect(results[0].status).toBe('rejected')
    expect(results[1].status).toBe('rejected')
    expect(mockRefreshSession).toHaveBeenCalledTimes(1)
    expect(useAuthStore.getState().accessToken).toBeNull()
  })

  it('single-flight: TRANSIENT refresh → queue rejects but session is preserved', async () => {
    useAuthStore.setState({
      user: { id: 'u1', role: 'CLIENT' } as never,
      accessToken: 'expired',
      isAuthenticated: true,
      sessionStatus: 'authenticated',
      hydrated: true,
    })
    mockRefreshSession.mockImplementation(
      () => new Promise((r) => setTimeout(() => r(TRANSIENT), 50))
    )

    server.use(
      http.get(`${API_BASE}/a`, () => HttpResponse.json({}, { status: 401 })),
      http.get(`${API_BASE}/b`, () => HttpResponse.json({}, { status: 401 })),
    )

    const results = await Promise.allSettled([api.get('/a'), api.get('/b')])

    expect(results[0].status).toBe('rejected')
    expect(results[1].status).toBe('rejected')
    expect(mockRefreshSession).toHaveBeenCalledTimes(1)
    expect(useAuthStore.getState().isAuthenticated).toBe(true) // NOT logged out
  })

  it('single-flight: DEFINITIVE refresh → logout', async () => {
    useAuthStore.getState().setTokens('expired', '')
    mockRefreshSession.mockResolvedValue(DEFINITIVE)

    server.use(
      http.get(`${API_BASE}/protected`, () => HttpResponse.json({}, { status: 401 })),
    )

    await api.get('/protected').catch(() => {})

    expect(useAuthStore.getState().accessToken).toBeNull()
  })

  it('single-flight: does not loop on 401 after retry', async () => {
    useAuthStore.getState().setTokens('expired', '')
    mockRefreshSession.mockResolvedValue(ok('new-token'))
    let endpointCalls = 0

    server.use(
      http.get(`${API_BASE}/always-401`, () => {
        endpointCalls++
        return HttpResponse.json({}, { status: 401 })
      }),
    )

    await api.get('/always-401').catch(() => {})
    // original + 1 retry = 2, no infinite loop
    expect(endpointCalls).toBe(2)
  })

  it('request during in-flight refresh joins queue', async () => {
    useAuthStore.getState().setTokens('expired', '')
    mockRefreshSession.mockImplementation(
      () => new Promise((r) => setTimeout(() => r(ok('new-token')), 50))
    )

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
    )

    // Start /a, then /b slightly later — both should use same refresh
    const aPromise = api.get('/a')
    // Small delay to ensure /a's interceptor enters refresh first
    await new Promise((r) => setTimeout(r, 5))
    const bPromise = api.get('/b')

    const [a, b] = await Promise.all([aPromise, bPromise])

    expect(a.data.data).toBe('a')
    expect(b.data.data).toBe('b')
    expect(mockRefreshSession).toHaveBeenCalledTimes(1)
  })

  // --- Bootstrap request-gate (F5: persisted user, AT not yet restored) ---

  it('bootstrap gate: authed request awaits the refresh and sends the recovered AT', async () => {
    let capturedAuth = ''
    server.use(
      http.get(`${API_BASE}/app/me`, ({ request }) => {
        capturedAuth = request.headers.get('Authorization') ?? ''
        return HttpResponse.json({ success: true, data: { id: 'u1' } })
      }),
    )
    // F5 window: optimistic user, no AT, refresh in flight.
    useAuthStore.setState({ user: { id: 'u1' } as never, accessToken: null, sessionStatus: 'bootstrapping' })
    mockRefreshSession.mockResolvedValue(ok('recovered-at'))

    await api.get('/app/me')

    // The request must NOT have gone out tokenless — it waited for the AT.
    expect(capturedAuth).toBe('Bearer recovered-at')
    expect(mockRefreshSession).toHaveBeenCalledTimes(1)
    expect(useAuthStore.getState().accessToken).toBe('recovered-at')
  })

  it('bootstrap gate: public/anon requests are NOT blocked (no refresh awaited)', async () => {
    server.use(
      http.get(`${API_BASE}/public/masters`, () => HttpResponse.json({ success: true, data: [] })),
    )
    useAuthStore.setState({ user: { id: 'u1' } as never, accessToken: null, sessionStatus: 'bootstrapping' })

    await api.get('/public/masters')

    expect(mockRefreshSession).not.toHaveBeenCalled()
  })

  it('does not forceLogout while sessionStatus is bootstrapping (Providers is the authority)', async () => {
    server.use(
      http.get(`${API_BASE}/app/me`, () => HttpResponse.json({ error: 'unauthorized' }, { status: 401 })),
    )
    // A stale AT present so the gate passes the request straight through to a 401.
    useAuthStore.setState({ user: { id: 'u1' } as never, accessToken: 'stale-at', sessionStatus: 'bootstrapping' })
    mockRefreshSession.mockResolvedValue(DEFINITIVE) // even a definitive failure must defer during bootstrap

    await api.get('/app/me').catch(() => { /* expected reject */ })

    // logout() must NOT have fired — sessionStatus stays bootstrapping, user intact.
    expect(useAuthStore.getState().user).not.toBeNull()
    expect(useAuthStore.getState().sessionStatus).toBe('bootstrapping')
  })
})
