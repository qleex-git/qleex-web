import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock the shared axios wrapper so we assert on URLs + bodies without a network.
// `vi.hoisted` so the fns exist before the hoisted vi.mock factory runs.
const { get, post, put, del } = vi.hoisted(() => ({
  get: vi.fn(() => Promise.resolve({ data: { data: [] } })),
  post: vi.fn(() => Promise.resolve({ data: { data: {} } })),
  put: vi.fn(() => Promise.resolve({ data: { data: {} } })),
  del: vi.fn(() => Promise.resolve({ data: { data: null } })),
}))

vi.mock('@/lib/api/helpers', () => ({
  api: { get, post, put, delete: del },
}))

import { salonResourcesApi, salonCalendarApi } from '@/lib/api/salons'

describe('salonResourcesApi', () => {
  beforeEach(() => vi.clearAllMocks())

  it('list → GET /app/salons/me/resources', () => {
    salonResourcesApi.list()
    expect(get).toHaveBeenCalledWith('/app/salons/me/resources')
  })

  it('create → POST /app/salons/me/resources with name + kind', () => {
    salonResourcesApi.create({ name: 'Кабинет 1', kind: 'ROOM' })
    expect(post).toHaveBeenCalledWith('/app/salons/me/resources', { name: 'Кабинет 1', kind: 'ROOM' })
  })

  it('update → PUT /app/salons/me/resources/{id} with partial body', () => {
    salonResourcesApi.update('res-1', { name: 'Кабинет 2', active: false })
    expect(put).toHaveBeenCalledWith('/app/salons/me/resources/res-1', { name: 'Кабинет 2', active: false })
  })

  it('update can toggle kind', () => {
    salonResourcesApi.update('res-1', { kind: 'EQUIPMENT' })
    expect(put).toHaveBeenCalledWith('/app/salons/me/resources/res-1', { kind: 'EQUIPMENT' })
  })

  it('delete → DELETE /app/salons/me/resources/{id}', () => {
    salonResourcesApi.delete('res-1')
    expect(del).toHaveBeenCalledWith('/app/salons/me/resources/res-1')
  })
})

describe('salonCalendarApi.setBookingResource', () => {
  beforeEach(() => vi.clearAllMocks())

  it('assigns a resource → PUT /app/bookings/{id}/resource', () => {
    salonCalendarApi.setBookingResource('bk-1', 'res-9')
    expect(put).toHaveBeenCalledWith('/app/bookings/bk-1/resource', { salonResourceId: 'res-9' })
  })

  it('clears a resource with null', () => {
    salonCalendarApi.setBookingResource('bk-1', null)
    expect(put).toHaveBeenCalledWith('/app/bookings/bk-1/resource', { salonResourceId: null })
  })
})
