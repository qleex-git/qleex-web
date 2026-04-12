import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('@/hooks/useSalonAnalytics', () => ({
  useSalonAnalyticsPage: vi.fn(() => ({
    stats: { data: null, isLoading: false, isError: false },
    services: { data: null, isLoading: false },
    peakTimes: { data: null, isLoading: false },
    clientMix: { data: null, isLoading: false },
    occupancy: { data: null, isLoading: false },
    isLoading: false,
    isError: false,
  })),
}))

vi.mock('@/hooks/admin/useDateRange', () => ({
  useDateRange: () => ({
    from: '2025-06-01',
    to: '2025-06-30',
    preset: '30d',
    setPreset: vi.fn(),
    setFrom: vi.fn(),
    setTo: vi.fn(),
  }),
}))

vi.mock('@/components/admin/analytics/DateRangePicker', () => ({
  DateRangePicker: () => React.createElement('div', { 'data-testid': 'date-picker' }),
}))

vi.mock('@/components/admin/analytics/KPICard', () => ({
  KPICard: ({ title, value }: { title: string; value: string | number }) =>
    React.createElement('div', { 'data-testid': `kpi-${title}` }, `${title}: ${value}`),
}))

vi.mock('@/components/admin/analytics/AnalyticsLineChart', () => ({
  AnalyticsLineChart: () => React.createElement('div', { 'data-testid': 'line-chart' }),
}))

vi.mock('@/components/admin/analytics/AnalyticsBarChart', () => ({
  AnalyticsBarChart: () => React.createElement('div', { 'data-testid': 'bar-chart' }),
}))

import { SalonAnalyticsPage } from '../SalonAnalyticsPage'
import { useSalonAnalyticsPage } from '@/hooks/useSalonAnalytics'

describe('SalonAnalyticsPage', () => {
  it('shows "Нет данных" when stats data is null', () => {
    render(<SalonAnalyticsPage />)
    expect(screen.getByText(/нет данных/i)).toBeInTheDocument()
  })

  it('shows loading shimmer when loading', () => {
    vi.mocked(useSalonAnalyticsPage).mockReturnValue({
      stats: { data: null, isLoading: true, isError: false },
      services: { data: null, isLoading: true },
      peakTimes: { data: null, isLoading: true },
      clientMix: { data: null, isLoading: true },
      occupancy: { data: null, isLoading: true },
      isLoading: true,
      isError: false,
    } as never)
    const { container } = render(<SalonAnalyticsPage />)
    expect(container.querySelectorAll('[class*="shimmer"], [class*="animate-pulse"]').length).toBeGreaterThan(0)
  })

  it('renders date picker and content when stats data exists', () => {
    vi.mocked(useSalonAnalyticsPage).mockReturnValue({
      stats: {
        data: {
          totalBookings: 42, completedBookings: 35, gmvKopecks: 210000,
          uniqueClients: 28, completionRate: 83, avgRating: 4.8,
          reviewCount: 15, deltaBookings: 5, deltaGmvPercent: 10,
          deltaCompletionRate: 2, deltaAvgRating: 0.1,
          bookingTimeline: [], revenueTimeline: [],
          lifetimeRepeatClientRate: 45,
          masters: [], topService: null, peakDay: null,
        },
        isLoading: false,
        isError: false,
      },
      services: { data: { services: [] }, isLoading: false },
      peakTimes: { data: null, isLoading: false },
      clientMix: { data: null, isLoading: false },
      occupancy: { data: null, isLoading: false },
      isLoading: false,
      isError: false,
    } as never)
    render(<SalonAnalyticsPage />)
    expect(screen.getByTestId('date-picker')).toBeInTheDocument()
    const text = document.body.textContent ?? ''
    expect(text).toContain('42')
  })
})
