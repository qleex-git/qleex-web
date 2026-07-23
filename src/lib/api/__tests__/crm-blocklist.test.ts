import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock the shared axios wrapper so we assert on URLs + bodies without a network.
const { get, post, put, del } = vi.hoisted(() => ({
  get: vi.fn(() => Promise.resolve({ data: { data: [] } })),
  post: vi.fn(() => Promise.resolve({ data: { data: {} } })),
  put: vi.fn(() => Promise.resolve({ data: { data: {} } })),
  del: vi.fn(() => Promise.resolve({ data: { data: null } })),
}))

vi.mock('@/lib/api/helpers', () => ({
  api: { get, post, put, delete: del },
}))

import { crmApi } from '@/lib/api/misc'

describe('crmApi — «чёрный список» (blocklist)', () => {
  beforeEach(() => vi.clearAllMocks())

  it('getBlockedClients → GET /app/masters/me/clients/blocked', () => {
    crmApi.getBlockedClients()
    expect(get).toHaveBeenCalledWith('/app/masters/me/clients/blocked')
  })

  it('blockClient with a reason → POST /clients/{id}/block with { reason }', () => {
    crmApi.blockClient('cl-1', 'частые неявки')
    expect(post).toHaveBeenCalledWith('/app/masters/me/clients/cl-1/block', { reason: 'частые неявки' })
  })

  it('blockClient without a reason → POST with { reason: null } (backend accepts null)', () => {
    crmApi.blockClient('cl-2')
    expect(post).toHaveBeenCalledWith('/app/masters/me/clients/cl-2/block', { reason: null })
  })

  it('blockClient with explicit null reason → POST with { reason: null }', () => {
    crmApi.blockClient('cl-3', null)
    expect(post).toHaveBeenCalledWith('/app/masters/me/clients/cl-3/block', { reason: null })
  })

  it('unblockClient → DELETE /clients/{id}/block', () => {
    crmApi.unblockClient('cl-1')
    expect(del).toHaveBeenCalledWith('/app/masters/me/clients/cl-1/block')
  })
})
