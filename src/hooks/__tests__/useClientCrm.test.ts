import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { crmApi } from '@/lib/api'

const API_BASE = 'http://localhost:8080/api/v1'

function ok<T>(data: T) {
  return HttpResponse.json({ success: true, data })
}

const server = setupServer()

beforeEach(() => {
  server.listen({ onUnhandledRequest: 'bypass' })
})
afterEach(() => { server.resetHandlers(); server.close() })

describe('crmApi', () => {
  it('getClients calls GET /app/masters/me/clients', async () => {
    server.use(
      http.get(`${API_BASE}/app/masters/me/clients`, () =>
        ok({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 20 }))
    )
    const res = await crmApi.getClients()
    expect(res.data.data?.content).toEqual([])
  })

  it('getClients passes filter params', async () => {
    let url: URL | null = null
    server.use(
      http.get(`${API_BASE}/app/masters/me/clients`, ({ request }) => {
        url = new URL(request.url)
        return ok({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 20 })
      })
    )
    await crmApi.getClients({ segment: 'LOYAL', sort: 'SPEND_DESC', q: 'Anna', page: 1 })
    expect(url!.searchParams.get('segment')).toBe('LOYAL')
    expect(url!.searchParams.get('sort')).toBe('SPEND_DESC')
    expect(url!.searchParams.get('q')).toBe('Anna')
    expect(url!.searchParams.get('page')).toBe('1')
  })

  it('getBirthdays calls GET /app/masters/me/clients/birthdays', async () => {
    server.use(
      http.get(`${API_BASE}/app/masters/me/clients/birthdays`, () =>
        ok([{ clientId: 'c1', name: 'Anna', birthday: '1990-06-03', daysUntil: 2 }]))
    )
    const res = await crmApi.getBirthdays(7)
    expect(res.data.data).toHaveLength(1)
    expect(res.data.data![0]!.name).toBe('Anna')
  })

  it('getClientNote calls GET /app/masters/me/client-notes/:id', async () => {
    const clientId = '00000000-0000-0000-0000-000000000001'
    server.use(
      http.get(`${API_BASE}/app/masters/me/client-notes/${clientId}`, () =>
        ok({ clientId, note: 'test', alert: null, tags: [], updatedAt: '2025-06-01T10:00:00Z' }))
    )
    const res = await crmApi.getClientNote(clientId)
    expect(res.data.data?.note).toBe('test')
  })

  it('upsertClientNote calls PUT /app/masters/me/client-notes/:id', async () => {
    const clientId = '00000000-0000-0000-0000-000000000001'
    let body: Record<string, unknown> = {}
    server.use(
      http.put(`${API_BASE}/app/masters/me/client-notes/${clientId}`, async ({ request }) => {
        body = await request.json() as Record<string, unknown>
        return ok({ clientId, note: 'updated', alert: null, tags: [], updatedAt: '2025-06-01T10:00:00Z' })
      })
    )
    await crmApi.upsertClientNote(clientId, { note: 'updated', internalRating: 4 })
    expect(body.note).toBe('updated')
    expect(body.internalRating).toBe(4)
  })

  it('upsertClientNote sends clear flags', async () => {
    const clientId = '00000000-0000-0000-0000-000000000001'
    let body: Record<string, unknown> = {}
    server.use(
      http.put(`${API_BASE}/app/masters/me/client-notes/${clientId}`, async ({ request }) => {
        body = await request.json() as Record<string, unknown>
        return ok({ clientId, note: '', alert: null, tags: [], updatedAt: '2025-06-01T10:00:00Z' })
      })
    )
    await crmApi.upsertClientNote(clientId, { clearAlert: true, clearBirthday: true })
    expect(body.clearAlert).toBe(true)
    expect(body.clearBirthday).toBe(true)
  })

  it('deleteClientNote calls DELETE', async () => {
    const clientId = '00000000-0000-0000-0000-000000000001'
    let called = false
    server.use(
      http.delete(`${API_BASE}/app/masters/me/client-notes/${clientId}`, () => {
        called = true
        return ok(null)
      })
    )
    await crmApi.deleteClientNote(clientId)
    expect(called).toBe(true)
  })

  it('getTags calls GET /app/masters/me/tags', async () => {
    server.use(
      http.get(`${API_BASE}/app/masters/me/tags`, () =>
        ok([{ id: 't1', name: 'VIP', color: '#EF4444' }]))
    )
    const res = await crmApi.getTags()
    expect(res.data.data).toHaveLength(1)
    expect(res.data.data![0]!.name).toBe('VIP')
  })

  it('createTag calls POST /app/masters/me/tags', async () => {
    let body: Record<string, unknown> = {}
    server.use(
      http.post(`${API_BASE}/app/masters/me/tags`, async ({ request }) => {
        body = await request.json() as Record<string, unknown>
        return ok({ id: 't1', name: 'VIP', color: '#EF4444' })
      })
    )
    await crmApi.createTag({ name: 'VIP', color: '#EF4444' })
    expect(body.name).toBe('VIP')
    expect(body.color).toBe('#EF4444')
  })

  it('assignTag calls POST /client-tags/:clientId/:tagId', async () => {
    let called = false
    server.use(
      http.post(`${API_BASE}/app/masters/me/client-tags/c1/t1`, () => {
        called = true
        return ok({ id: 't1', name: 'VIP', color: '#EF4444' })
      })
    )
    await crmApi.assignTag('c1', 't1')
    expect(called).toBe(true)
  })

  it('removeTag calls DELETE /client-tags/:clientId/:tagId', async () => {
    let called = false
    server.use(
      http.delete(`${API_BASE}/app/masters/me/client-tags/c1/t1`, () => {
        called = true
        return ok(null)
      })
    )
    await crmApi.removeTag('c1', 't1')
    expect(called).toBe(true)
  })

  it('updateBookingNote calls PUT /bookings/:id/note', async () => {
    let body: Record<string, unknown> = {}
    server.use(
      http.put(`${API_BASE}/app/bookings/b1/note`, async ({ request }) => {
        body = await request.json() as Record<string, unknown>
        return ok({})
      })
    )
    await crmApi.updateBookingNote('b1', { note: 'test note' })
    expect(body.note).toBe('test note')
  })
})
