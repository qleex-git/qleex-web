import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { adminApi, analyticsApi, supportApi } from '../admin-api'

const API_BASE = 'http://localhost:8080/api/v1'

function ok<T>(data: T) {
  return HttpResponse.json({ success: true, data })
}

const server = setupServer()

beforeEach(() => server.listen({ onUnhandledRequest: 'bypass' }))
afterEach(() => { server.resetHandlers(); server.close() })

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
    await adminApi.changeRole('u1', 'MASTER', 'test reason')
    expect(body.role).toBe('MASTER')
    expect(body.reason).toBe('test reason')
  })

  it('listPortfolio passes page, size, and status params', async () => {
    let url = ''
    server.use(
      http.get(`${API_BASE}/admin/portfolio`, ({ request }) => {
        url = request.url
        return ok([])
      })
    )
    await adminApi.listPortfolio(1, 20, 'APPROVED')
    expect(url).toContain('page=1')
    expect(url).toContain('size=20')
    expect(url).toContain('status=APPROVED')
  })

  it('listPortfolio omits status when undefined', async () => {
    let url = ''
    server.use(
      http.get(`${API_BASE}/admin/portfolio`, ({ request }) => {
        url = request.url
        return ok([])
      })
    )
    await adminApi.listPortfolio(0, 50)
    expect(url).not.toContain('status=')
  })

  it('moderatePhoto calls PATCH with body', async () => {
    let body: Record<string, unknown> = {}
    server.use(
      http.patch(`${API_BASE}/admin/portfolio/photo1/moderate`, async ({ request }) => {
        body = await request.json() as Record<string, unknown>
        return ok(null)
      })
    )
    await adminApi.moderatePhoto('photo1', 'REJECTED', 'inappropriate content')
    expect(body.status).toBe('REJECTED')
    expect(body.reason).toBe('inappropriate content')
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
