import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const mockReplace = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: mockReplace, back: vi.fn() }),
  usePathname: () => '/support/bookings',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/lib/admin-api', () => ({
  supportApi: { listBookings: vi.fn() },
}))
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))

import SupportBookingsPage from '../page'
import { supportApi } from '@/lib/admin-api'

const mockListBookings = vi.mocked(supportApi.listBookings)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const booking = {
  id: 'b1', masterId: 'm1', masterName: 'Анна Иванова', clientId: 'c1', serviceId: 's1',
  serviceTitle: 'Стрижка', startsAt: '2024-01-15T10:00:00Z', endsAt: '2024-01-15T11:00:00Z',
  status: 'PENDING' as const, createdAt: '2024-01-14T10:00:00Z',
}

beforeEach(() => vi.clearAllMocks())

describe('SupportBookingsPage', () => {
  it('renders heading', () => {
    mockListBookings.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<SupportBookingsPage />, { wrapper })
    expect(screen.getByText('Записи')).toBeInTheDocument()
  })

  it('renders bookings', async () => {
    mockListBookings.mockResolvedValue({ data: { success: true, data: [booking] } } as never)
    render(<SupportBookingsPage />, { wrapper })
    await waitFor(() => {
      // DataSurface renders both mobile cards and desktop table
      expect(screen.getAllByText('Анна Иванова').length).toBeGreaterThanOrEqual(1)
      expect(screen.getAllByText('Стрижка').length).toBeGreaterThanOrEqual(1)
    })
  })

  it('renders filter buttons', () => {
    mockListBookings.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<SupportBookingsPage />, { wrapper })
    expect(screen.getByText('Все')).toBeInTheDocument()
    expect(screen.getAllByText('Ожидает').length).toBeGreaterThanOrEqual(1)
  })

  it('filters by status', async () => {
    const confirmed = { ...booking, id: 'b2', masterName: 'Мария', status: 'CONFIRMED' as const }
    mockListBookings.mockResolvedValue({
      data: { success: true, data: [booking, confirmed] },
    } as never)
    render(<SupportBookingsPage />, { wrapper })
    await waitFor(() => expect(screen.getAllByText('Анна Иванова').length).toBeGreaterThanOrEqual(1))

    const btn = screen.getAllByText('Подтверждена').find((el) => el.tagName === 'BUTTON')!
    fireEvent.click(btn)
    // useFilterParams writes status to URL via router.replace
    expect(mockReplace).toHaveBeenCalledWith(
      expect.stringContaining('status=CONFIRMED'),
      expect.anything(),
    )
  })

  it('renders empty state', async () => {
    mockListBookings.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<SupportBookingsPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('Записи не найдены')).toBeInTheDocument()
    })
  })

  it('renders error card on initial load error', async () => {
    mockListBookings.mockRejectedValue(new Error('Network error'))
    render(<SupportBookingsPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('Повторить')).toBeInTheDocument()
    })
  })
})
