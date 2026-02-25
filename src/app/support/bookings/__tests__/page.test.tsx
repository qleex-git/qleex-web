import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/admin-api', () => ({
  supportApi: { listBookings: vi.fn() },
}))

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

  it('renders table with bookings', async () => {
    mockListBookings.mockResolvedValue({ data: { success: true, data: [booking] } } as never)
    render(<SupportBookingsPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('Анна Иванова')).toBeInTheDocument()
      expect(screen.getByText('Стрижка')).toBeInTheDocument()
    })
  })

  it('renders filter buttons', () => {
    mockListBookings.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<SupportBookingsPage />, { wrapper })
    expect(screen.getByText('Все')).toBeInTheDocument()
    expect(screen.getByText('Ожидает')).toBeInTheDocument()
    expect(screen.getByText('Подтверждена')).toBeInTheDocument()
    expect(screen.getByText('Завершена')).toBeInTheDocument()
    expect(screen.getByText('Отменена')).toBeInTheDocument()
    expect(screen.getByText('Неявка')).toBeInTheDocument()
  })

  it('filters by status', async () => {
    const confirmed = { ...booking, id: 'b2', masterName: 'Мария', status: 'CONFIRMED' as const }
    mockListBookings.mockResolvedValue({
      data: { success: true, data: [booking, confirmed] },
    } as never)
    render(<SupportBookingsPage />, { wrapper })
    await waitFor(() => expect(screen.getByText('Анна Иванова')).toBeInTheDocument())

    // "Подтверждена" appears in both filter button and status badge; target the button
    const btn = screen.getAllByText('Подтверждена').find((el) => el.tagName === 'BUTTON')!
    fireEvent.click(btn)
    expect(screen.queryByText('Анна Иванова')).not.toBeInTheDocument()
    expect(screen.getByText('Мария')).toBeInTheDocument()
  })

  it('renders empty state', async () => {
    mockListBookings.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<SupportBookingsPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('Записи не найдены')).toBeInTheDocument()
    })
  })
})
