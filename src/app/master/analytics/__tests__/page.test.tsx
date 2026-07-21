import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

/**
 * M5 — «две десктоп-таблицы на телефоне». The service breakdown is a 9-column
 * table; below the desktop breakpoint it must be a stack of cards, following the
 * «Записи» screen (`master/bookings`): `space-y-* md:hidden` cards next to a
 * `hidden md:block` table — NOT a sideways scroller and NOT a `sm:` split that
 * still leaves a 9-column table on a 640px phone.
 */

const mockGetMyProfile = vi.fn()

vi.mock('@/lib/api', () => ({
  mastersApi: { getMyProfile: () => mockGetMyProfile() },
}))

vi.mock('@/hooks/admin/useDateRange', () => ({
  useDateRange: () => ({
    from: '2026-06-01', to: '2026-06-30', preset: '30d',
    setPreset: vi.fn(), setFrom: vi.fn(), setTo: vi.fn(),
  }),
}))

vi.mock('@/components/admin/analytics/DateRangePicker', () => ({
  DateRangePicker: () => React.createElement('div', { 'data-testid': 'date-picker' }),
}))
vi.mock('@/components/admin/analytics/KPICard', () => ({
  KPICard: ({ title }: { title: string }) => React.createElement('div', null, title),
}))
vi.mock('@/components/admin/analytics/AnalyticsLineChart', () => ({
  AnalyticsLineChart: () => React.createElement('div', { 'data-testid': 'line-chart' }),
}))
vi.mock('@/components/admin/analytics/AnalyticsBarChart', () => ({
  AnalyticsBarChart: () => React.createElement('div', { 'data-testid': 'bar-chart' }),
}))

const dashboard = {
  totalBookings: 10, completedBookings: 8, gmvKopecks: 500000,
  materialCostKopecks: 0, marginKopecks: 500000, uniqueClients: 6,
  completionRate: 80, avgRating: 4.8, reviewCount: 3,
  deltaBookings: null, deltaGmvPercent: null, deltaCompletionRate: null, deltaAvgRating: null,
  lifetimeRepeatClientRate: null,
  bookingTimeline: [], revenueTimeline: [],
}

const services = {
  services: [
    {
      serviceId: 'svc-1', name: 'Маникюр', bookings: 7, completed: 6, cancelled: 1,
      completionRate: 86, revenueKopecks: 350000, materialCostKopecks: 0,
      marginKopecks: 350000, avgRating: 4.9,
    },
  ],
}

vi.mock('@/hooks/useMasterAnalytics', () => ({
  useMasterDashboard: () => ({ data: dashboard, isLoading: false }),
  useMasterServiceBreakdown: () => ({ data: services }),
  useMasterPeakTimes: () => ({ data: null }),
  useMasterOccupancy: () => ({ data: null }),
}))

import MasterAnalyticsPage from '../page'

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  mockGetMyProfile.mockResolvedValue({
    data: { success: true, data: { id: 'm1', profileType: 'INDIVIDUAL' } },
  })
})

describe('MasterAnalyticsPage — service breakdown responsiveness', () => {
  it('hides the wide table below the desktop breakpoint', async () => {
    render(<MasterAnalyticsPage />, { wrapper })
    const table = await screen.findByTestId('service-breakdown-table')
    expect(table.className).toMatch(/hidden/)
    expect(table.className).toMatch(/md:block/)
    // A `sm:` split still shows a 9-column table on a 640px phone.
    expect(table.className).not.toMatch(/sm:block/)
  })

  it('renders one stacked card per service on mobile', async () => {
    render(<MasterAnalyticsPage />, { wrapper })
    const list = await screen.findByTestId('service-breakdown-cards')
    expect(list.className).toMatch(/md:hidden/)
    expect(list.className).not.toMatch(/sm:hidden/)

    const card = screen.getByTestId('service-breakdown-card-svc-1')
    // Built from the design-system primitive, not hand-rolled class soup.
    expect(card.dataset.slot).toBe('card')
    // Every number the desktop row carries must survive the switch to cards.
    expect(card.textContent).toContain('Маникюр')
    expect(card.textContent).toContain('7')
    expect(card.textContent).toContain('6')
    expect(card.textContent).toContain('1')
    expect(card.textContent).toContain('86%')
    expect(card.textContent).toContain('4.9')
    expect(card.textContent).toMatch(/3[\s ]?500/)
  })

  it('does not put the breakdown in a horizontal scroller on mobile', async () => {
    render(<MasterAnalyticsPage />, { wrapper })
    const list = await screen.findByTestId('service-breakdown-cards')
    expect(list.className).not.toMatch(/overflow-x-auto/)
  })
})
