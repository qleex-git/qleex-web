import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useAuthStore } from '@/stores/auth'

vi.mock('@/hooks/useRequireAuth', () => ({
  useRequireAuth: () => true,
}))

vi.mock('@/hooks/useBookings', () => ({
  useBookings: vi.fn(),
  useCancelBooking: () => ({ mutate: vi.fn(), isPending: false }),
  useConfirmBooking: () => ({ mutate: vi.fn(), isPending: false }),
  useCompleteBooking: () => ({ mutate: vi.fn(), isPending: false }),
  useNoShow: () => ({ mutate: vi.fn(), isPending: false }),
  useArriveBooking: () => ({ mutate: vi.fn(), isPending: false }),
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

beforeEach(() => {
  vi.clearAllMocks()
  useAuthStore.setState({ accessToken: 'token', isAuthenticated: true } as never)
})

describe('BookingsPage', () => {
  it('renders tabs', () => {
    mockUseBookings.mockReturnValue({ data: [], isLoading: false } as never)
    render(<BookingsPage />, { wrapper })
    expect(screen.getByText('Предстоящие')).toBeInTheDocument()
    expect(screen.getByText('История')).toBeInTheDocument()
  })

  it('shows empty state when no upcoming bookings', () => {
    mockUseBookings.mockReturnValue({ data: [], isLoading: false } as never)
    render(<BookingsPage />, { wrapper })
    expect(screen.getByText('Нет предстоящих записей')).toBeInTheDocument()
  })

  it('renders booking cards', () => {
    mockUseBookings.mockReturnValue({
      data: [
        {
          id: 'b1',
          masterId: 'm1',
          masterName: 'Мария',
          clientId: 'c1',
          serviceId: 's1',
          serviceTitle: 'Маникюр',
          startsAt: '2099-03-15T10:00:00Z',
          endsAt: '2099-03-15T11:00:00Z',
          status: 'PENDING',
          createdAt: '2024-01-01T00:00:00Z',
        },
      ],
      isLoading: false,
    } as never)
    render(<BookingsPage />, { wrapper })
    expect(screen.getByText('Мария')).toBeInTheDocument()
    expect(screen.getByText('Маникюр')).toBeInTheDocument()
  })

  it('renders page title', () => {
    mockUseBookings.mockReturnValue({ data: [], isLoading: false } as never)
    render(<BookingsPage />, { wrapper })
    expect(screen.getByText('Мои записи')).toBeInTheDocument()
  })

  it('shows CLIENT_ARRIVED booking in upcoming tab', () => {
    mockUseBookings.mockReturnValue({
      data: [
        {
          id: 'b2',
          masterId: 'm1',
          masterName: 'Елена',
          clientId: 'c1',
          serviceId: 's1',
          serviceTitle: 'Стрижка',
          startsAt: '2099-03-15T10:00:00Z',
          endsAt: '2099-03-15T11:00:00Z',
          status: 'CLIENT_ARRIVED',
          createdAt: '2024-01-01T00:00:00Z',
        },
      ],
      isLoading: false,
    } as never)
    render(<BookingsPage />, { wrapper })
    expect(screen.getByText('Елена')).toBeInTheDocument()
    expect(screen.getByText('Стрижка')).toBeInTheDocument()
  })

  it('renders without error when no ?open param', () => {
    mockUseBookings.mockReturnValue({ data: [], isLoading: false } as never)
    render(<BookingsPage />, { wrapper })
    expect(screen.getByText('Мои записи')).toBeInTheDocument()
  })
})
