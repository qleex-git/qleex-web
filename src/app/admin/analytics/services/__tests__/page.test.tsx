import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/hooks/admin/useAnalytics', () => ({
  useAnalyticsServices: vi.fn(),
}))

vi.mock('@/hooks/admin/useDateRange', () => ({
  useDateRange: () => ({
    from: '2024-01-01', to: '2024-01-31', preset: '30d' as const,
    setPreset: vi.fn(), customFrom: '', customTo: '',
    setCustomFrom: vi.fn(), setCustomTo: vi.fn(),
  }),
}))

import ServicesAnalyticsPage from '../page'
import { useAnalyticsServices } from '@/hooks/admin/useAnalytics'

const mockServices = vi.mocked(useAnalyticsServices)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const mockData = {
  avgPrice: 2500, avgDurationMinutes: 45,
  topServices: [
    { name: 'Стрижка', totalBookings: 50, completedBookings: 45, avgPrice: 2000, avgDurationMinutes: 30 },
    { name: 'Маникюр', totalBookings: 30, completedBookings: 28, avgPrice: 3000, avgDurationMinutes: 60 },
  ],
}

beforeEach(() => vi.clearAllMocks())

describe('ServicesAnalyticsPage', () => {
  it('renders avg KPIs', () => {
    mockServices.mockReturnValue({ data: mockData, isLoading: false } as never)
    render(<ServicesAnalyticsPage />, { wrapper })
    expect(screen.getByText('2500 ₽')).toBeInTheDocument()
    expect(screen.getByText('45 мин')).toBeInTheDocument()
  })

  it('renders services table', () => {
    mockServices.mockReturnValue({ data: mockData, isLoading: false } as never)
    render(<ServicesAnalyticsPage />, { wrapper })
    expect(screen.getByText('Популярные услуги')).toBeInTheDocument()
    expect(screen.getByText('Стрижка')).toBeInTheDocument()
    expect(screen.getByText('Маникюр')).toBeInTheDocument()
    expect(screen.getByText('2000 ₽')).toBeInTheDocument()
    expect(screen.getByText('3000 ₽')).toBeInTheDocument()
  })

  it('renders empty table state', () => {
    mockServices.mockReturnValue({
      data: { ...mockData, topServices: [] },
      isLoading: false,
    } as never)
    render(<ServicesAnalyticsPage />, { wrapper })
    // "Нет данных" inside the table section
    expect(screen.getByText('Нет данных')).toBeInTheDocument()
  })

  it('renders "Нет данных" when data is null', () => {
    mockServices.mockReturnValue({ data: undefined, isLoading: false } as never)
    render(<ServicesAnalyticsPage />, { wrapper })
    expect(screen.getByText('Нет данных')).toBeInTheDocument()
  })
})
