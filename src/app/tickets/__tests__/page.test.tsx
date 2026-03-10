import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/hooks/useRequireAuth', () => ({ useRequireAuth: () => true }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/tickets',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/lib/api', () => ({
  ticketsApi: { list: vi.fn(), getById: vi.fn(), create: vi.fn(), addReply: vi.fn() },
}))

import TicketsPage from '../page'
import { ticketsApi } from '@/lib/api'

const mockList = vi.mocked(ticketsApi.list)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => vi.clearAllMocks())

describe('TicketsPage', () => {
  it('renders tickets list', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: [{
      id: 't1', authorId: 'u1', authorName: 'Client', authorRole: 'CLIENT',
      bookingId: undefined, type: 'GENERAL', status: 'OPEN', category: 'OTHER',
      severity: 'STANDARD', source: 'DIRECT', subject: 'Test',
      replyCount: 1, lastReplyAt: '2025-06-01T10:00:00Z', lastReplyPreview: 'Hello',
      lastReplyByRole: 'CLIENT', waitingFor: 'SUPPORT', hasUnreadStaffReply: false,
      createdAt: '2025-06-01T10:00:00Z', updatedAt: '2025-06-01T10:00:00Z',
    }] } } as never)

    render(<TicketsPage />, { wrapper })
    await waitFor(() => expect(screen.getByText('Test')).toBeInTheDocument())
  })

  it('renders "Нужна помощь?" button', () => {
    mockList.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<TicketsPage />, { wrapper })
    expect(screen.getByTestId('new-ticket-btn')).toBeInTheDocument()
  })

  it('renders empty state', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<TicketsPage />, { wrapper })
    await waitFor(() => expect(screen.getByTestId('tickets-empty')).toBeInTheDocument())
  })
})
