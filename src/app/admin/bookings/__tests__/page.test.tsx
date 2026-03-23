import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const mockReplace = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: mockReplace, back: vi.fn() }),
  usePathname: () => '/admin/bookings',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@/lib/admin-api', () => ({
  adminApi: { listBookings: vi.fn() },
}))
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))

import AdminBookingsPage from '../page'
import { adminApi } from '@/lib/admin-api'

const mockListBookings = vi.mocked(adminApi.listBookings)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const booking = {
  id: 'b1',
  masterId: 'm1',
  masterName: 'Анна Иванова',
  clientId: 'c1',
  serviceId: 's1',
  serviceTitle: 'Стрижка',
  startsAt: '2024-01-15T10:00:00Z',
  endsAt: '2024-01-15T11:00:00Z',
  status: 'PENDING' as const,
  createdAt: '2024-01-14T10:00:00Z',
}

beforeEach(() => vi.clearAllMocks())

describe('AdminBookingsPage', () => {
  it('renders heading', () => {
    mockListBookings.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<AdminBookingsPage />, { wrapper })
    // SplitView renders list in both desktop and mobile regions
    expect(screen.getAllByText('Записи').length).toBeGreaterThanOrEqual(1)
  })

  it('renders bookings in both card and table views', async () => {
    mockListBookings.mockResolvedValue({ data: { success: true, data: [booking] } } as never)
    render(<AdminBookingsPage />, { wrapper })
    await waitFor(() => {
      // DataSurface renders both mobile cards and desktop table
      expect(screen.getAllByText('Анна Иванова').length).toBeGreaterThanOrEqual(1)
      expect(screen.getAllByText('Стрижка').length).toBeGreaterThanOrEqual(1)
    })
  })

  it('renders status filter buttons', () => {
    mockListBookings.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<AdminBookingsPage />, { wrapper })
    expect(screen.getAllByText('Все').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Ожидает').length).toBeGreaterThanOrEqual(1)
  })

  it('calculates and renders duration', async () => {
    mockListBookings.mockResolvedValue({ data: { success: true, data: [booking] } } as never)
    render(<AdminBookingsPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getAllByText('60 мин').length).toBeGreaterThanOrEqual(1)
    })
  })

  it('filters bookings by status', async () => {
    const confirmed = { ...booking, id: 'b2', masterName: 'Мария', status: 'CONFIRMED' }
    mockListBookings.mockResolvedValue({ data: { success: true, data: [booking, confirmed] } } as never)
    render(<AdminBookingsPage />, { wrapper })
    await waitFor(() => expect(screen.getAllByText('Анна Иванова').length).toBeGreaterThanOrEqual(1))

    // Find filter button (not status badge)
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
    render(<AdminBookingsPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getAllByText('Записи не найдены').length).toBeGreaterThanOrEqual(1)
    })
  })
})
