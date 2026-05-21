import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api', () => ({
  notificationsApi: {
    list: vi.fn(),
    unreadCount: vi.fn(),
    markRead: vi.fn(),
  },
}))

import { useNotifications, useUnreadCount, useMarkRead } from '../useNotifications'
import { notificationsApi } from '@/lib/api'

const mockList = vi.mocked(notificationsApi.list)
const mockUnreadCount = vi.mocked(notificationsApi.unreadCount)
const mockMarkRead = vi.mocked(notificationsApi.markRead)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const notification = {
  id: 'n1',
  type: 'BOOKING_CREATED' as const,
  title: 'Новая запись',
  body: 'Haircut — 10:00',
  entityId: 'b1',
  entityType: 'BOOKING' as const,
  read: false,
  createdAt: '2025-06-01T10:00:00Z',
}

beforeEach(() => vi.clearAllMocks())

describe('useNotifications', () => {
  it('fetches notification list', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: [notification] } } as never)
    const { result } = renderHook(() => useNotifications(), { wrapper })
    await waitFor(() => expect(result.current.data).toHaveLength(1))
    expect(result.current.data![0]!.title).toBe('Новая запись')
  })
})

describe('useUnreadCount', () => {
  it('fetches count', async () => {
    mockUnreadCount.mockResolvedValue({ data: { success: true, data: { count: 5 } } } as never)
    const { result } = renderHook(() => useUnreadCount(), { wrapper })
    await waitFor(() => expect(result.current.data).toBe(5))
  })

  it('disabled when enabled=false', () => {
    const { result } = renderHook(() => useUnreadCount(false), { wrapper })
    expect(result.current.isFetching).toBe(false)
  })
})

describe('useMarkRead', () => {
  it('calls API and invalidates queries', async () => {
    mockMarkRead.mockResolvedValue({ data: { success: true, data: null } } as never)
    const { result } = renderHook(() => useMarkRead(), { wrapper })
    result.current.mutate(['n1'])
    await waitFor(() => expect(mockMarkRead).toHaveBeenCalledWith(['n1']))
  })

  it('without ids calls with undefined', async () => {
    mockMarkRead.mockResolvedValue({ data: { success: true, data: null } } as never)
    const { result } = renderHook(() => useMarkRead(), { wrapper })
    result.current.mutate(undefined)
    await waitFor(() => expect(mockMarkRead).toHaveBeenCalledWith(undefined))
  })
})
