import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/admin-api', () => ({
  adminApi: {
    stats: vi.fn(),
    listBookings: vi.fn(),
  },
}))

vi.mock('@/hooks/useRequireAuth', () => ({
  useRequireAuth: () => true,
}))

import AdminPage from '../page'
import { adminApi } from '@/lib/admin-api'

const mockStats = vi.mocked(adminApi.stats)
const mockListBookings = vi.mocked(adminApi.listBookings)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => vi.clearAllMocks())

describe('AdminPage', () => {
  it('renders stat cards after loading', async () => {
    mockStats.mockResolvedValue({
      data: {
        success: true,
        data: { totalUsers: 150, totalMasters: 12, totalBookings: 300, pendingBookings: 8 },
      },
    } as never)
    mockListBookings.mockResolvedValue({
      data: { success: true, data: [] },
    } as never)

    render(<AdminPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('150')).toBeInTheDocument()
      expect(screen.getByText('12')).toBeInTheDocument()
      expect(screen.getByText('300')).toBeInTheDocument()
      expect(screen.getByText('8')).toBeInTheDocument()
    })
  })

  it('renders stat labels', async () => {
    mockStats.mockResolvedValue({
      data: {
        success: true,
        data: { totalUsers: 1, totalMasters: 1, totalBookings: 1, pendingBookings: 1 },
      },
    } as never)
    mockListBookings.mockResolvedValue({
      data: { success: true, data: [] },
    } as never)

    render(<AdminPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('Пользователи')).toBeInTheDocument()
      expect(screen.getByText('Мастера')).toBeInTheDocument()
    })
  })

  it('renders recent bookings section', async () => {
    mockStats.mockResolvedValue({
      data: {
        success: true,
        data: { totalUsers: 0, totalMasters: 0, totalBookings: 0, pendingBookings: 0 },
      },
    } as never)
    mockListBookings.mockResolvedValue({
      data: { success: true, data: [] },
    } as never)

    render(<AdminPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('Последние записи')).toBeInTheDocument()
    })
  })

  it('shows error card for stats while bookings still render', async () => {
    mockStats.mockRejectedValue(new Error('fail'))
    mockListBookings.mockResolvedValue({
      data: { success: true, data: [] },
    } as never)

    render(<AdminPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByTestId('query-error-card')).toBeInTheDocument()
      expect(screen.getByText('Последние записи')).toBeInTheDocument()
    })
  })
})
