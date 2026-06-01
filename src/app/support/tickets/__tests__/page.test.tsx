import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

let mockSearchParams = new URLSearchParams()
const mockReplace = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: mockReplace, back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/support/tickets',
  useSearchParams: () => mockSearchParams,
}))

vi.mock('@/lib/admin-api', () => ({
  supportApi: { listTickets: vi.fn(), getTicket: vi.fn(), replyToTicket: vi.fn(), changeTicketStatus: vi.fn() },
}))
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))

import SupportTicketsPage from '../page'
import { supportApi } from '@/lib/admin-api'

const mockListTickets = vi.mocked(supportApi.listTickets)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const ticket = {
  id: 't1', authorId: 'u1', authorName: 'Client', authorRole: 'CLIENT',
  bookingId: undefined, type: 'GENERAL' as const, status: 'OPEN' as const, category: 'OTHER' as const,
  severity: 'STANDARD' as const, source: 'DIRECT' as const, subject: 'Help needed',
  replyCount: 1, lastReplyAt: '2025-06-01T10:00:00Z', lastReplyPreview: 'Hello',
  lastReplyByRole: 'CLIENT', waitingFor: 'SUPPORT' as const, hasUnreadStaffReply: false,
  createdAt: '2025-06-01T10:00:00Z', updatedAt: '2025-06-01T10:00:00Z',
}

beforeEach(() => {
  vi.clearAllMocks()
  mockSearchParams = new URLSearchParams()
})

describe('SupportTicketsPage', () => {
  it('renders ticket list from support API', async () => {
    mockListTickets.mockResolvedValue({ data: { success: true, data: [ticket] } } as never)
    render(<SupportTicketsPage />, { wrapper })
    await waitFor(() => expect(screen.getAllByText('Help needed').length).toBeGreaterThanOrEqual(1))
  })

  it('reads the status filter from the URL and passes it to the API', async () => {
    mockSearchParams = new URLSearchParams('status=OPEN')
    mockListTickets.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<SupportTicketsPage />, { wrapper })

    await waitFor(() => {
      expect(mockListTickets).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'OPEN' }),
      )
    })
  })

  it('writes the status filter to the URL (survives nav / back / reload)', () => {
    mockListTickets.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<SupportTicketsPage />, { wrapper })

    fireEvent.change(screen.getAllByTestId('status-filter')[0]!, { target: { value: 'OPEN' } })

    expect(mockReplace).toHaveBeenCalledWith('/support/tickets?status=OPEN', { scroll: false })
  })

  it('renders heading', () => {
    mockListTickets.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<SupportTicketsPage />, { wrapper })
    expect(screen.getAllByText('Тикеты').length).toBeGreaterThanOrEqual(1)
  })
})
