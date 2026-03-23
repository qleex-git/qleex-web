import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/hooks/admin/useAnalytics', () => ({
  useAnalyticsMasters: vi.fn(),
  useAnalyticsOnboarding: vi.fn().mockReturnValue({ data: null }),
}))

vi.mock('@/hooks/admin/useDateRange', () => ({
  useDateRange: () => ({
    from: '2024-01-01', to: '2024-01-31', preset: '30d' as const,
    setPreset: vi.fn(), customFrom: '', customTo: '',
    setCustomFrom: vi.fn(), setCustomTo: vi.fn(),
  }),
}))

import MastersAnalyticsPage from '../page'
import { useAnalyticsMasters } from '@/hooks/admin/useAnalytics'

const mockMasters = vi.mocked(useAnalyticsMasters)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const mockData = {
  totalActive: 25, newInPeriod: 5, avgBookingsPerMaster: 8.3,
  topMasters: [
    { displayName: 'Анна', city: 'Москва', totalBookings: 40, completedBookings: 35,
      completionRate: 87.5, avgResponseMinutes: 15 },
  ],
}

beforeEach(() => vi.clearAllMocks())

describe('MastersAnalyticsPage', () => {
  it('renders KPI cards', () => {
    mockMasters.mockReturnValue({ data: mockData, isLoading: false } as never)
    render(<MastersAnalyticsPage />, { wrapper })
    expect(screen.getByText('25')).toBeInTheDocument()
    expect(screen.getByText('5')).toBeInTheDocument()
    expect(screen.getByText('8.3')).toBeInTheDocument()
  })

  it('renders top masters table', () => {
    mockMasters.mockReturnValue({ data: mockData, isLoading: false } as never)
    render(<MastersAnalyticsPage />, { wrapper })
    expect(screen.getByText('Рейтинг мастеров')).toBeInTheDocument()
    expect(screen.getByText('Анна')).toBeInTheDocument()
    expect(screen.getByText('Москва')).toBeInTheDocument()
    expect(screen.getByText('40')).toBeInTheDocument()
    expect(screen.getByText('88%')).toBeInTheDocument()
    expect(screen.getByText('15 мин')).toBeInTheDocument()
  })

  it('renders empty state for top masters', () => {
    mockMasters.mockReturnValue({
      data: { ...mockData, topMasters: [] },
      isLoading: false,
    } as never)
    render(<MastersAnalyticsPage />, { wrapper })
    // The "Нет данных" inside the Рейтинг мастеров section
    expect(screen.getByText('Нет данных')).toBeInTheDocument()
  })

  it('renders "Нет данных" when data is null', () => {
    mockMasters.mockReturnValue({ data: undefined, isLoading: false } as never)
    render(<MastersAnalyticsPage />, { wrapper })
    expect(screen.getByText('Нет данных')).toBeInTheDocument()
  })
})
