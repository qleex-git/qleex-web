import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
})

vi.mock('@/hooks/admin/useAnalytics', () => ({
  useAnalyticsBookings: vi.fn(),
}))

vi.mock('@/hooks/admin/useDateRange', () => ({
  useDateRange: () => ({
    from: '2024-01-01', to: '2024-01-31', preset: '30d' as const,
    setPreset: vi.fn(), customFrom: '', customTo: '',
    setCustomFrom: vi.fn(), setCustomTo: vi.fn(),
  }),
}))

import BookingsAnalyticsPage from '../page'
import { useAnalyticsBookings } from '@/hooks/admin/useAnalytics'

const mockBookings = vi.mocked(useAnalyticsBookings)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const mockData = {
  completionRate: 72.5, cancellationRate: 15.0, noShowRate: 5.3,
  avgConfirmTimeMinutes: 18,
  statusBreakdown: { COMPLETED: 100, CANCELLED: 20, PENDING: 10 },
  timeline: [{ date: '2024-01-01', created: 10, completed: 8, cancelled: 2 }],
  peakHours: [{ hour: 10, count: 50 }],
  peakDays: [{ day: 'Пн', count: 80 }],
  avgLeadTimeMinutes: 120,
}

beforeEach(() => vi.clearAllMocks())

describe('BookingsAnalyticsPage', () => {
  it('renders rate KPIs', () => {
    mockBookings.mockReturnValue({ data: mockData, isLoading: false } as never)
    render(<BookingsAnalyticsPage />, { wrapper })
    expect(screen.getByText('72.5%')).toBeInTheDocument()
    expect(screen.getByText('15.0%')).toBeInTheDocument()
    expect(screen.getByText('5.3%')).toBeInTheDocument()
    expect(screen.getByText('18 мин')).toBeInTheDocument()
  })

  it('renders "Нет данных" when data is null', () => {
    mockBookings.mockReturnValue({ data: undefined, isLoading: false } as never)
    render(<BookingsAnalyticsPage />, { wrapper })
    expect(screen.getByText('Нет данных')).toBeInTheDocument()
  })

  it('renders section headings', () => {
    mockBookings.mockReturnValue({ data: mockData, isLoading: false } as never)
    render(<BookingsAnalyticsPage />, { wrapper })
    expect(screen.getByText('Статусы')).toBeInTheDocument()
    expect(screen.getByText('Тренд записей')).toBeInTheDocument()
    expect(screen.getByText('Пиковые часы')).toBeInTheDocument()
    expect(screen.getByText('По дням недели')).toBeInTheDocument()
  })

  it('renders lead time when present', () => {
    mockBookings.mockReturnValue({ data: mockData, isLoading: false } as never)
    render(<BookingsAnalyticsPage />, { wrapper })
    // 120 minutes >= 60, so displayed as hours
    expect(screen.getByText('2.0 ч')).toBeInTheDocument()
    expect(screen.getByText('Среднее время до записи')).toBeInTheDocument()
  })

  it('hides lead time section when null', () => {
    mockBookings.mockReturnValue({
      data: { ...mockData, avgLeadTimeMinutes: null },
      isLoading: false,
    } as never)
    render(<BookingsAnalyticsPage />, { wrapper })
    expect(screen.queryByText('Среднее время до записи')).not.toBeInTheDocument()
  })
})
