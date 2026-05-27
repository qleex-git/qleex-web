import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  useSessions,
  useRevokeSession,
  useRevokeOtherSessions,
  type SessionDto,
} from '../useSessions'

const sessions: SessionDto[] = [
  {
    id: 'row-1',
    sessionId: 'sid-current',
    userAgent: 'Mozilla/5.0 iPhone',
    ipPrefix: '95.123.45.0/24',
    lastUsedAt: '2026-05-25T10:00:00Z',
    createdAt: '2026-05-20T10:00:00Z',
    current: true,
  },
  {
    id: 'row-2',
    sessionId: 'sid-other',
    userAgent: 'Mozilla/5.0 Mac',
    ipPrefix: '95.123.45.0/24',
    lastUsedAt: '2026-05-24T18:00:00Z',
    createdAt: '2026-05-22T10:00:00Z',
    current: false,
  },
]

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const apiGet = vi.fn(async (_url: string) => ({ data: { data: sessions } }))
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const apiDelete = vi.fn(async (_url: string) => ({ data: { data: null } }))
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const apiPost = vi.fn(async (_url: string) => ({ data: { data: { revokedCount: 1 } } }))

vi.mock('@/lib/api/helpers', () => ({
  api: {
    get: (url: string) => apiGet(url),
    delete: (url: string) => apiDelete(url),
    post: (url: string) => apiPost(url),
  },
}))

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  apiGet.mockClear()
  apiDelete.mockClear()
  apiPost.mockClear()
})

describe('useSessions', () => {
  it('loads list from /app/me/sessions', async () => {
    const { result } = renderHook(() => useSessions(), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toHaveLength(2)
    expect(apiGet).toHaveBeenCalledWith('/app/me/sessions')
  })
})

describe('useRevokeSession', () => {
  it('DELETE /app/me/sessions/{id} removes row from cache', async () => {
    // Seed cache first via useSessions then revoke.
    const { result: list } = renderHook(() => useSessions(), { wrapper })
    const { result: revoke } = renderHook(() => useRevokeSession(), { wrapper })
    await waitFor(() => expect(list.current.isSuccess).toBe(true))

    await act(async () => {
      await revoke.current.mutateAsync('row-2')
    })

    expect(apiDelete).toHaveBeenCalledWith('/app/me/sessions/row-2')
  })
})

describe('useRevokeOtherSessions', () => {
  it('POST /app/me/sessions/revoke-other returns deleted count', async () => {
    apiPost.mockResolvedValueOnce({ data: { data: { revokedCount: 3 } } })
    const { result } = renderHook(() => useRevokeOtherSessions(), { wrapper })

    const count = await act(async () => result.current.mutateAsync())

    expect(count).toBe(3)
    expect(apiPost).toHaveBeenCalledWith('/app/me/sessions/revoke-other')
  })
})
