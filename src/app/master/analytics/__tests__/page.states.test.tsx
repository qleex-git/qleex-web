import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

/**
 * Фаза 4 — «ошибка загрузки показывается как “у вас нет записей”».
 *
 * `IndividualAnalyticsPage` учитывала только `isLoading`; при упавшем запросе
 * `dashboard === undefined` и мастеру показывалась пустота «Нет данных за
 * выбранный период · Данные появятся после первых записей» — ложь про его
 * бизнес. Салонная половина той же фичи ветку `isError` имела: разъезд внутри
 * одной страницы.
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

const mockRefetch = vi.fn()
const mockUseMasterDashboard = vi.fn()

vi.mock('@/hooks/useMasterAnalytics', () => ({
  useMasterDashboard: () => mockUseMasterDashboard(),
  useMasterServiceBreakdown: () => ({ data: null }),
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
  mockUseMasterDashboard.mockReturnValue({
    data: undefined, isLoading: false, isError: false, refetch: mockRefetch,
  })
})

describe('MasterAnalyticsPage — error vs empty', () => {
  it('renders a distinct error state (not the empty state) when the dashboard query fails', async () => {
    mockUseMasterDashboard.mockReturnValue({
      data: undefined, isLoading: false, isError: true, refetch: mockRefetch,
    })

    await act(async () => { render(<MasterAnalyticsPage />, { wrapper }) })

    expect(await screen.findByTestId('analytics-error')).toBeInTheDocument()
    expect(screen.queryByTestId('analytics-empty')).not.toBeInTheDocument()
    // The lie: an error must never claim the master has no bookings.
    expect(screen.queryByText(/появятся после первых записей/i)).not.toBeInTheDocument()
    expect(screen.getByText(/не удалось загрузить/i)).toBeInTheDocument()
  })

  it('error state offers a retry that actually refetches', async () => {
    mockUseMasterDashboard.mockReturnValue({
      data: undefined, isLoading: false, isError: true, refetch: mockRefetch,
    })
    const user = userEvent.setup()

    await act(async () => { render(<MasterAnalyticsPage />, { wrapper }) })
    await user.click(await screen.findByRole('button', { name: /повторить/i }))

    expect(mockRefetch).toHaveBeenCalledTimes(1)
  })

  it('keeps the date-range picker reachable in the error state', async () => {
    mockUseMasterDashboard.mockReturnValue({
      data: undefined, isLoading: false, isError: true, refetch: mockRefetch,
    })

    await act(async () => { render(<MasterAnalyticsPage />, { wrapper }) })

    expect(await screen.findByTestId('date-picker')).toBeInTheDocument()
  })
})

describe('MasterAnalyticsPage — empty state goes through the design system', () => {
  it('renders EmptyState with a real way forward, not a bare centred paragraph', async () => {
    await act(async () => { render(<MasterAnalyticsPage />, { wrapper }) })

    const empty = await screen.findByTestId('analytics-empty')
    expect(empty).toBeInTheDocument()
    // A page-owning (`default`-size) empty state must offer an action — the
    // Фаза-2 contract locked in EmptyState's own types.
    expect(empty.className).not.toMatch(/py-20/)
    const cta = screen.getByRole('link', { name: /календар/i })
    expect(cta).toHaveAttribute('href', '/master/calendar')
  })

  it('keeps the date-range picker reachable in the empty state (period is changeable)', async () => {
    await act(async () => { render(<MasterAnalyticsPage />, { wrapper }) })

    expect(await screen.findByTestId('date-picker')).toBeInTheDocument()
  })
})
