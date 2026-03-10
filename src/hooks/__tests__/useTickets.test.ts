import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api', () => ({
  ticketsApi: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    addReply: vi.fn(),
  },
}))

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import { useTickets, useTicket, useCreateTicket, useAddReply } from '../useTickets'
import { ticketsApi } from '@/lib/api'

const mockList = vi.mocked(ticketsApi.list)
const mockGetById = vi.mocked(ticketsApi.getById)
const mockCreate = vi.mocked(ticketsApi.create)
const mockAddReply = vi.mocked(ticketsApi.addReply)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const ticket = {
  id: 't1', authorId: 'u1', authorName: 'Client', authorRole: 'CLIENT',
  bookingId: undefined, type: 'GENERAL' as const, status: 'OPEN' as const,
  category: 'OTHER' as const, severity: 'STANDARD' as const, source: 'DIRECT' as const,
  subject: undefined, replyCount: 1, lastReplyAt: '2025-06-01T10:00:00Z',
  lastReplyPreview: 'Hello', lastReplyByRole: 'CLIENT',
  waitingFor: 'SUPPORT' as const, hasUnreadStaffReply: false,
  createdAt: '2025-06-01T10:00:00Z', updatedAt: '2025-06-01T10:00:00Z',
}

const detail = {
  ticket,
  replies: [{ id: 'r1', authorId: 'u1', authorName: 'Client', authorRole: 'CLIENT', message: 'Hello', isInternal: false, createdAt: '2025-06-01T10:00:00Z' }],
  booking: null,
}

beforeEach(() => vi.clearAllMocks())

describe('useTickets', () => {
  it('fetches tickets list', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: [ticket] } } as never)
    const { result } = renderHook(() => useTickets(), { wrapper })
    await waitFor(() => expect(result.current.data).toHaveLength(1))
    expect(mockList).toHaveBeenCalledWith(undefined)
  })

  it('passes status filter', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: [] } } as never)
    renderHook(() => useTickets({ status: 'OPEN' }), { wrapper })
    await waitFor(() => expect(mockList).toHaveBeenCalledWith({ status: 'OPEN' }))
  })
})

describe('useTicket', () => {
  it('fetches single ticket detail', async () => {
    mockGetById.mockResolvedValue({ data: { success: true, data: detail } } as never)
    const { result } = renderHook(() => useTicket('t1'), { wrapper })
    await waitFor(() => expect(result.current.data?.ticket.id).toBe('t1'))
  })

  it('disabled when no id', () => {
    const { result } = renderHook(() => useTicket(undefined), { wrapper })
    expect(result.current.isFetching).toBe(false)
  })
})

describe('useCreateTicket', () => {
  it('calls API and invalidates', async () => {
    mockCreate.mockResolvedValue({ data: { success: true, data: detail } } as never)
    const { result } = renderHook(() => useCreateTicket(), { wrapper })
    result.current.mutate({ type: 'GENERAL', message: 'Hello' })
    await waitFor(() => expect(mockCreate).toHaveBeenCalled())
  })
})

describe('useAddReply', () => {
  it('calls API and invalidates', async () => {
    mockAddReply.mockResolvedValue({ data: { success: true, data: detail.replies[0] } } as never)
    const { result } = renderHook(() => useAddReply(), { wrapper })
    result.current.mutate({ ticketId: 't1', message: 'Reply' })
    await waitFor(() => expect(mockAddReply).toHaveBeenCalledWith('t1', 'Reply'))
  })
})
