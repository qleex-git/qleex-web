import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { authApi, mastersApi, bookingsApi, adminApi, analyticsApi, supportApi } from '../api'

const API_BASE = 'http://localhost:8080/api/v1'

function ok<T>(data: T) {
  return HttpResponse.json({ success: true, data })
}

const server = setupServer()

beforeEach(() => server.listen({ onUnhandledRequest: 'bypass' }))
afterEach(() => { server.resetHandlers(); server.close() })

describe('authApi', () => {
  it('requestOtp calls POST /auth/otp/request', async () => {
    let body: Record<string, unknown> = {}
    server.use(
      http.post(`${API_BASE}/auth/otp/request`, async ({ request }) => {
        body = await request.json() as Record<string, unknown>
        return ok(null)
      })
    )
    await authApi.requestOtp('+79001234567')
    expect(body).toEqual({ identifier: '+79001234567' })
  })

  it('verifyOtp calls POST /auth/otp/verify', async () => {
    let body: Record<string, unknown> = {}
    server.use(
      http.post(`${API_BASE}/auth/otp/verify`, async ({ request }) => {
        body = await request.json() as Record<string, unknown>
        return ok({ accessToken: 'at', refreshToken: 'rt' })
      })
    )
    const res = await authApi.verifyOtp('+79001234567', '0000')
    expect(body).toEqual({ identifier: '+79001234567', code: '0000' })
    expect(res.data.data?.accessToken).toBe('at')
  })

  it('loginTelegram calls POST /auth/telegram', async () => {
    let body: Record<string, unknown> = {}
    server.use(
      http.post(`${API_BASE}/auth/telegram`, async ({ request }) => {
        body = await request.json() as Record<string, unknown>
        return ok({ accessToken: 'at', refreshToken: 'rt' })
      })
    )
    await authApi.loginTelegram('init-data-string')
    expect(body).toEqual({ initData: 'init-data-string' })
  })

  it('refresh calls POST /auth/refresh', async () => {
    let body: Record<string, unknown> = {}
    server.use(
      http.post(`${API_BASE}/auth/refresh`, async ({ request }) => {
        body = await request.json() as Record<string, unknown>
        return ok({ accessToken: 'new-at', refreshToken: 'new-rt' })
      })
    )
    await authApi.refresh('old-rt')
    expect(body).toEqual({ refreshToken: 'old-rt' })
  })

  it('whoami calls GET /app/me', async () => {
    server.use(
      http.get(`${API_BASE}/app/me`, () =>
        ok({ id: '1', role: 'CLIENT', status: 'ACTIVE', createdAt: '2024-01-01' })
      )
    )
    const res = await authApi.whoami()
    expect(res.data.data?.id).toBe('1')
  })
})

describe('mastersApi', () => {
  it('list calls GET /public/masters with city param', async () => {
    let url = ''
    server.use(
      http.get(`${API_BASE}/public/masters`, ({ request }) => {
        url = request.url
        return ok([])
      })
    )
    await mastersApi.list('ekaterinburg')
    expect(url).toContain('city=ekaterinburg')
  })

  it('getById calls GET /public/masters/:id', async () => {
    server.use(
      http.get(`${API_BASE}/public/masters/abc`, () =>
        ok({ id: 'abc', displayName: 'Test' })
      )
    )
    const res = await mastersApi.getById('abc')
    expect(res.data.data?.displayName).toBe('Test')
  })

  it('getSlots passes date and serviceId params', async () => {
    let url = ''
    server.use(
      http.get(`${API_BASE}/public/masters/m1/slots`, ({ request }) => {
        url = request.url
        return ok([])
      })
    )
    await mastersApi.getSlots('m1', '2099-01-15', 's1')
    expect(url).toContain('date=2099-01-15')
    expect(url).toContain('serviceId=s1')
  })

  it('createProfile calls POST /app/masters/me', async () => {
    let body: Record<string, unknown> = {}
    server.use(
      http.post(`${API_BASE}/app/masters/me`, async ({ request }) => {
        body = await request.json() as Record<string, unknown>
        return ok({ id: 'new' })
      })
    )
    await mastersApi.createProfile({ displayName: 'Alice', city: 'Москва' })
    expect(body.displayName).toBe('Alice')
    expect(body.city).toBe('Москва')
  })
})

describe('bookingsApi', () => {
  it('create calls POST /app/bookings', async () => {
    let body: Record<string, unknown> = {}
    server.use(
      http.post(`${API_BASE}/app/bookings`, async ({ request }) => {
        body = await request.json() as Record<string, unknown>
        return ok({ id: 'b1' })
      })
    )
    await bookingsApi.create({ masterId: 'm1', serviceId: 's1', startsAt: '2099-01-15T10:00:00Z' })
    expect(body.masterId).toBe('m1')
    expect(body.serviceId).toBe('s1')
  })

  it('list calls GET /app/bookings', async () => {
    server.use(http.get(`${API_BASE}/app/bookings`, () => ok([])))
    const res = await bookingsApi.list()
    expect(res.data.data).toEqual([])
  })

  it('confirm calls POST /app/bookings/:id/confirm', async () => {
    server.use(
      http.post(`${API_BASE}/app/bookings/b1/confirm`, () =>
        ok({ id: 'b1', status: 'CONFIRMED' })
      )
    )
    const res = await bookingsApi.confirm('b1')
    expect(res.data.data?.status).toBe('CONFIRMED')
  })

  it('cancel calls DELETE /app/bookings/:id', async () => {
    server.use(
      http.delete(`${API_BASE}/app/bookings/b1`, () =>
        ok({ id: 'b1', status: 'CANCELLED' })
      )
    )
    const res = await bookingsApi.cancel('b1', 'changed plans')
    expect(res.data.data?.status).toBe('CANCELLED')
  })

  it('complete calls POST /app/bookings/:id/complete', async () => {
    server.use(
      http.post(`${API_BASE}/app/bookings/b1/complete`, () =>
        ok({ id: 'b1', status: 'COMPLETED' })
      )
    )
    const res = await bookingsApi.complete('b1')
    expect(res.data.data?.status).toBe('COMPLETED')
  })

  it('noShow calls POST /app/bookings/:id/no-show', async () => {
    server.use(
      http.post(`${API_BASE}/app/bookings/b1/no-show`, () =>
        ok({ id: 'b1', status: 'NO_SHOW' })
      )
    )
    const res = await bookingsApi.noShow('b1')
    expect(res.data.data?.status).toBe('NO_SHOW')
  })
})

describe('adminApi', () => {
  it('stats calls GET /admin/stats', async () => {
    server.use(
      http.get(`${API_BASE}/admin/stats`, () =>
        ok({ totalUsers: 100, totalMasters: 10, totalBookings: 50, pendingBookings: 5 })
      )
    )
    const res = await adminApi.stats()
    expect(res.data.data?.totalUsers).toBe(100)
  })

  it('listUsers calls GET /admin/users', async () => {
    server.use(http.get(`${API_BASE}/admin/users`, () => ok([])))
    const res = await adminApi.listUsers()
    expect(res.data.data).toEqual([])
  })

  it('changeRole calls PATCH /admin/users/:id/role', async () => {
    let body: Record<string, unknown> = {}
    server.use(
      http.patch(`${API_BASE}/admin/users/u1/role`, async ({ request }) => {
        body = await request.json() as Record<string, unknown>
        return ok({ id: 'u1', role: 'MASTER' })
      })
    )
    await adminApi.changeRole('u1', 'MASTER')
    expect(body.role).toBe('MASTER')
  })
})

describe('analyticsApi', () => {
  it('overview passes from/to params', async () => {
    let url = ''
    server.use(
      http.get(`${API_BASE}/admin/analytics/overview`, ({ request }) => {
        url = request.url
        return ok({ totalUsers: 1 })
      })
    )
    await analyticsApi.overview('2024-01-01', '2024-01-31')
    expect(url).toContain('from=2024-01-01')
    expect(url).toContain('to=2024-01-31')
  })

  it('realtime calls GET /admin/analytics/realtime', async () => {
    server.use(
      http.get(`${API_BASE}/admin/analytics/realtime`, () =>
        ok({ activeUsersNow: 5 })
      )
    )
    const res = await analyticsApi.realtime()
    expect(res.data.data?.activeUsersNow).toBe(5)
  })
})

describe('supportApi', () => {
  it('searchUsers passes q param', async () => {
    let url = ''
    server.use(
      http.get(`${API_BASE}/support/users`, ({ request }) => {
        url = request.url
        return ok([])
      })
    )
    await supportApi.searchUsers('test@email.com')
    expect(url).toContain('q=test')
  })
})
