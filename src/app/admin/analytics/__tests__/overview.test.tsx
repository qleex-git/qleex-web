import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/hooks/admin/useAnalytics', () => ({
  useAnalyticsOverview: vi.fn(),
  useAnalyticsRealtime: vi.fn(),
}))

vi.mock('@/hooks/admin/useDateRange', () => ({
  useDateRange: () => ({
    from: '2024-01-01', to: '2024-01-31', preset: '30d' as const,
    setPreset: vi.fn(), customFrom: '', customTo: '',
    setCustomFrom: vi.fn(), setCustomTo: vi.fn(),
  }),
}))

import AnalyticsOverviewPage from '../page'
import { useAnalyticsOverview, useAnalyticsRealtime } from '@/hooks/admin/useAnalytics'

const mockOverview = vi.mocked(useAnalyticsOverview)
const mockRealtime = vi.mocked(useAnalyticsRealtime)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  mockRealtime.mockReturnValue({ data: undefined, isLoading: false } as never)
})

describe('AnalyticsOverviewPage', () => {
  it('renders KPI cards', () => {
    mockOverview.mockReturnValue({
      data: {
        totalUsers: 500, newUsersInPeriod: 50, activeUsersToday: 30,
        totalBookings: 200, bookingsInPeriod: 80, completionRate: 75.5,
        activeMasters: 15, avgConfirmMinutes: 12,
        deltaUsers: 5.2, deltaBookings: -3.1, deltaCompletionRate: 1.0, deltaMasters: 2.0,
        funnelSummary: null,
      },
      isLoading: false,
    } as never)
    render(<AnalyticsOverviewPage />, { wrapper })

    expect(screen.getByText('500')).toBeInTheDocument()
    expect(screen.getByText('80')).toBeInTheDocument()
    expect(screen.getByText('75.5%')).toBeInTheDocument()
    expect(screen.getByText('15')).toBeInTheDocument()
  })

  it('renders realtime banner', () => {
    mockOverview.mockReturnValue({
      data: {
        totalUsers: 1, newUsersInPeriod: 0, activeUsersToday: 0,
        totalBookings: 0, bookingsInPeriod: 0, completionRate: 0,
        activeMasters: 0, avgConfirmMinutes: null,
        deltaUsers: null, deltaBookings: null, deltaCompletionRate: null, deltaMasters: null,
        funnelSummary: null,
      },
      isLoading: false,
    } as never)
    mockRealtime.mockReturnValue({
      data: { activeUsersNow: 42, bookingsCreatedToday: 10, pendingBookings: 3,
        bookingsConfirmedToday: 0, bookingsCompletedToday: 0, eventsLast5Min: 0, topEventsLast5Min: [] },
      isLoading: false,
    } as never)

    render(<AnalyticsOverviewPage />, { wrapper })
    expect(screen.getByText('42')).toBeInTheDocument()
    expect(screen.getByText(/онлайн сейчас/)).toBeInTheDocument()
  })

  it('renders "Нет данных" when data is null', () => {
    mockOverview.mockReturnValue({ data: undefined, isLoading: false } as never)
    render(<AnalyticsOverviewPage />, { wrapper })
    expect(screen.getByText('Нет данных')).toBeInTheDocument()
  })

  it('renders funnel when funnelSummary has steps', () => {
    mockOverview.mockReturnValue({
      data: {
        totalUsers: 1, newUsersInPeriod: 0, activeUsersToday: 0,
        totalBookings: 0, bookingsInPeriod: 0, completionRate: 0,
        activeMasters: 0, avgConfirmMinutes: null,
        deltaUsers: null, deltaBookings: null, deltaCompletionRate: null, deltaMasters: null,
        funnelSummary: {
          steps: [
            { name: 'page_view', count: 100, conversionFromPrevious: null, conversionFromFirst: 100 },
            { name: 'booking_success', count: 10, conversionFromPrevious: 10, conversionFromFirst: 10 },
          ],
        },
      },
      isLoading: false,
    } as never)

    render(<AnalyticsOverviewPage />, { wrapper })
    expect(screen.getByText('Воронка записи')).toBeInTheDocument()
  })

  it('renders error card when overview fails', () => {
    mockOverview.mockReturnValue({ data: undefined, isLoading: false, isError: true, refetch: vi.fn() } as never)
    render(<AnalyticsOverviewPage />, { wrapper })
    expect(screen.getByTestId('query-error-card')).toBeInTheDocument()
    expect(screen.getByText('Повторить')).toBeInTheDocument()
  })

  it('renders completion rate percentage', () => {
    mockOverview.mockReturnValue({
      data: {
        totalUsers: 1, newUsersInPeriod: 0, activeUsersToday: 0,
        totalBookings: 0, bookingsInPeriod: 0, completionRate: 88.9,
        activeMasters: 0, avgConfirmMinutes: null,
        deltaUsers: null, deltaBookings: null, deltaCompletionRate: null, deltaMasters: null,
        funnelSummary: null,
      },
      isLoading: false,
    } as never)

    render(<AnalyticsOverviewPage />, { wrapper })
    expect(screen.getByText('88.9%')).toBeInTheDocument()
  })
})
