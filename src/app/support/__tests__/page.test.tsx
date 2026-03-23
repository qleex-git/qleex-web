import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/admin-api', () => ({
  supportApi: { listBookings: vi.fn() },
}))

import SupportDashboardPage from '../page'
import { supportApi } from '@/lib/admin-api'

const mockListBookings = vi.mocked(supportApi.listBookings)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const pending = {
  id: 'b1', masterId: 'm1', masterName: 'Анна', clientId: 'c1', serviceId: 's1',
  serviceTitle: 'Стрижка', startsAt: '2024-01-15T10:00:00Z', endsAt: '2024-01-15T11:00:00Z',
  status: 'PENDING' as const, createdAt: '2024-01-14T10:00:00Z',
}
const confirmed = {
  ...pending, id: 'b2', masterName: 'Мария', status: 'CONFIRMED' as const,
}

beforeEach(() => vi.clearAllMocks())

describe('SupportDashboardPage', () => {
  it('renders heading', () => {
    mockListBookings.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<SupportDashboardPage />, { wrapper })
    expect(screen.getByText('Поддержка — Дашборд')).toBeInTheDocument()
  })

  it('renders stat cards with counts', async () => {
    mockListBookings.mockResolvedValue({
      data: { success: true, data: [pending, confirmed] },
    } as never)
    render(<SupportDashboardPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('Ожидают подтверждения')).toBeInTheDocument()
      expect(screen.getByText('Подтверждённых')).toBeInTheDocument()
    })
  })

  it('renders quick links', () => {
    mockListBookings.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<SupportDashboardPage />, { wrapper })
    expect(screen.getByText('Все записи')).toBeInTheDocument()
    expect(screen.getByText('Пользователи')).toBeInTheDocument()
  })

  it('renders "Требуют внимания" section with pending bookings', async () => {
    mockListBookings.mockResolvedValue({ data: { success: true, data: [pending] } } as never)
    render(<SupportDashboardPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('Требуют внимания')).toBeInTheDocument()
      expect(screen.getAllByText('Анна').length).toBeGreaterThanOrEqual(1)
    })
  })

  it('hides "Требуют внимания" when no pending bookings', async () => {
    mockListBookings.mockResolvedValue({ data: { success: true, data: [confirmed] } } as never)
    render(<SupportDashboardPage />, { wrapper })
    await waitFor(() => {
      // confirmed loaded means query resolved
      expect(screen.queryByText('Требуют внимания')).not.toBeInTheDocument()
    })
  })

  it('renders stat card labels', async () => {
    mockListBookings.mockResolvedValue({ data: { success: true, data: [pending, pending, confirmed] } } as never)
    render(<SupportDashboardPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('2')).toBeInTheDocument() // 2 pending
      expect(screen.getByText('1')).toBeInTheDocument() // 1 confirmed
    })
  })
})
