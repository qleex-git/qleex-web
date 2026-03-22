import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/hooks/useBookings', () => ({
  useBookings: vi.fn(),
  useCancelBooking: () => ({ mutate: vi.fn(), isPending: false }),
  useConfirmBooking: () => ({ mutate: vi.fn(), isPending: false, variables: undefined }),
  useCompleteBooking: () => ({ mutate: vi.fn(), isPending: false, variables: undefined }),
  useNoShow: () => ({ mutate: vi.fn(), isPending: false, variables: undefined }),
  useArriveBooking: () => ({ mutate: vi.fn(), isPending: false, variables: undefined }),
}))

vi.mock('@/hooks/usePayment', () => ({
  usePayment: () => ({ state: 'idle', redirectToPayment: vi.fn() }),
}))

vi.mock('@/hooks/useMediaQuery', () => ({
  useMediaQuery: () => false,
}))

vi.mock('@/lib/focus', () => ({
  restoreFocus: vi.fn(),
}))

vi.mock('@/lib/analytics', () => ({
  track: vi.fn(),
}))

import BookingsPage from '../page'
import { useBookings } from '@/hooks/useBookings'

const mockUseBookings = vi.mocked(useBookings)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const bookingData = {
  id: 'b1',
  masterId: 'm1',
  masterName: 'Анна',
  clientId: 'c1',
  serviceId: 's1',
  serviceTitle: 'Маникюр',
  startsAt: '2099-06-01T10:00:00Z',
  endsAt: '2099-06-01T11:00:00Z',
  status: 'PENDING' as const,
  createdAt: '2024-01-01T00:00:00Z',
}

beforeEach(() => vi.clearAllMocks())

describe('Master Bookings Page', () => {
  it('renders "Записи" heading', async () => {
    mockUseBookings.mockReturnValue({ data: [], isLoading: false } as never)

    await act(async () => {
      render(<BookingsPage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Записи' })).toBeInTheDocument()
    })
  })

  it('shows "Записей пока нет" when empty', async () => {
    mockUseBookings.mockReturnValue({ data: [], isLoading: false } as never)

    await act(async () => {
      render(<BookingsPage />, { wrapper })
    })

    await waitFor(() => {
      // Both mobile and desktop empty states render in jsdom (no CSS media query)
      expect(screen.getAllByText(/Записей пока нет/i).length).toBeGreaterThanOrEqual(1)
    })
  })

  it('shows filter buttons', async () => {
    mockUseBookings.mockReturnValue({ data: [], isLoading: false } as never)

    await act(async () => {
      render(<BookingsPage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Все' })).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: /Ожидает/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Подтверждена/i })).toBeInTheDocument()
  })

  it('displays booking service title', async () => {
    mockUseBookings.mockReturnValue({ data: [bookingData], isLoading: false } as never)

    await act(async () => {
      render(<BookingsPage />, { wrapper })
    })

    await waitFor(() => {
      // Both mobile card and desktop table row render in jsdom (no CSS media query)
      expect(screen.getAllByText('Маникюр').length).toBeGreaterThanOrEqual(1)
    })
  })

  it('renders without error when no ?open param', async () => {
    mockUseBookings.mockReturnValue({ data: [], isLoading: false } as never)

    await act(async () => {
      render(<BookingsPage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Записи' })).toBeInTheDocument()
    })
  })
})
