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

import { masterCredentialsApi } from '@/lib/api/credentials'

describe('masterCredentialsApi', () => {
  beforeEach(() => vi.clearAllMocks())

  it('list → GET /app/masters/me/credentials', () => {
    masterCredentialsApi.list()
    expect(get).toHaveBeenCalledWith('/app/masters/me/credentials')
  })

  it('create → POST with title, kind, url, storageKey, issuer, issuedYear', () => {
    masterCredentialsApi.create({
      title: 'Диплом',
      kind: 'DIPLOMA',
      url: 'https://cdn/x.jpg',
      storageKey: 'k1',
      issuer: 'Центр',
      issuedYear: 2024,
    })
    expect(post).toHaveBeenCalledWith('/app/masters/me/credentials', {
      title: 'Диплом',
      kind: 'DIPLOMA',
      url: 'https://cdn/x.jpg',
      storageKey: 'k1',
      issuer: 'Центр',
      issuedYear: 2024,
    })
  })

  it('update → PUT /app/masters/me/credentials/{id} with metadata body', () => {
    masterCredentialsApi.update('c-1', { title: 'Сертификат', kind: 'CERTIFICATE' })
    expect(put).toHaveBeenCalledWith('/app/masters/me/credentials/c-1', {
      title: 'Сертификат',
      kind: 'CERTIFICATE',
    })
  })

  it('remove → DELETE /app/masters/me/credentials/{id}', () => {
    masterCredentialsApi.remove('c-1')
    expect(del).toHaveBeenCalledWith('/app/masters/me/credentials/c-1')
  })

  it('reorder → PUT /reorder with the { credentialIds } body the backend expects', () => {
    masterCredentialsApi.reorder(['c-2', 'c-1'])
    expect(put).toHaveBeenCalledWith('/app/masters/me/credentials/reorder', {
      credentialIds: ['c-2', 'c-1'],
    })
  })

  it('listForMaster → GET /public/masters/{id}/credentials', () => {
    masterCredentialsApi.listForMaster('m-9')
    expect(get).toHaveBeenCalledWith('/public/masters/m-9/credentials')
  })
})
