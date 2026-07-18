import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

/**
 * Triage re-sequence guard (audit Phase-1 #2 / Critical C3).
 *
 * The master cockpit must answer «что делать сейчас», not «как дела»:
 *   pending-confirmation strip → «Сегодня» → occupancy/quick-actions → earnings.
 * These tests assert DOM ORDER (via compareDocumentPosition), so they fail if a
 * future edit drops the earnings block back above today's appointments.
 */

// Fixed "today" so booking-day matching is deterministic across machines/TZs.
const NOW = new Date('2026-03-15T12:00:00')

const h = vi.hoisted(() => ({
  useBookings: vi.fn(),
  useSalonStats: vi.fn(),
  useSalonMasters: vi.fn(),
  getMyProfile: vi.fn(),
}))

// ── Data hooks — return exactly what each section needs, nothing more ──────
vi.mock('@/hooks/useToday', () => ({ useToday: () => NOW }))
vi.mock('@/stores/auth', () => ({ useAuthStore: () => ({ user: { id: 'm1', role: 'MASTER' } }) }))
vi.mock('@/hooks/useBookings', () => ({
  useBookings: () => h.useBookings(),
  useConfirmBooking: () => ({ mutate: vi.fn(), isPending: false, variables: undefined }),
  useArriveBooking: () => ({ mutate: vi.fn(), isPending: false, variables: undefined }),
  useCompleteBooking: () => ({ mutate: vi.fn(), isPending: false, variables: undefined }),
  useNoShow: () => ({ mutate: vi.fn(), isPending: false, variables: undefined }),
}))
vi.mock('@/hooks/useMasterStats', () => ({ useMasterStats: () => ({ data: undefined }) }))
vi.mock('@/hooks/useOnboardingCelebration', () => ({ useOnboardingCelebration: () => ({ visible: false, dismiss: vi.fn() }) }))
vi.mock('@/hooks/useFeePromoCelebration', () => ({ useFeePromoCelebration: () => ({ visible: false, dismiss: vi.fn() }) }))
vi.mock('@/hooks/useFeeStatus', () => ({ useFeeStatus: () => ({ data: undefined }) }))
vi.mock('@/hooks/useEarnings', () => ({
  useEarnings: () => ({ data: undefined, isLoading: false }),
  useEarningsDaily: () => ({ data: undefined, isLoading: false, isError: false }),
  useExportEarnings: () => ({ mutate: vi.fn(), isPending: false }),
}))
vi.mock('@/hooks/useSalonStats', () => ({ useSalonStats: () => h.useSalonStats() }))
vi.mock('@/hooks/useSalonMasters', () => ({ useSalonMasters: () => h.useSalonMasters() }))

// Only getMyProfile is reached (the shared ['master','me'] query in both dashboards).
vi.mock('@/lib/api', () => ({ mastersApi: { getMyProfile: h.getMyProfile } }))

// ── Presentational children → light stand-ins; we only assert section order ─
vi.mock('@/components/master/PeriodSelector', () => ({
  PeriodSelector: () => React.createElement('div', { 'data-testid': 'period-selector' }),
  computePeriod: () => ({ from: '2026-03-01', to: '2026-03-31', label: 'март 2026' }),
}))
vi.mock('@/components/master/EarningsChart', () => ({ EarningsChart: () => React.createElement('div', { 'data-testid': 'earnings-chart' }) }))
vi.mock('@/components/master/ProfileSetupCard', () => ({ ProfileSetupCard: () => React.createElement('div', { 'data-testid': 'profile-setup' }) }))
vi.mock('@/components/master/ModerationStatusCard', () => ({ ModerationStatusCard: () => React.createElement('div') }))
vi.mock('@/components/master/ModerationBanner', () => ({ ModerationBanner: () => React.createElement('div') }))
vi.mock('@/components/master/ShareProfileCard', () => ({ ShareProfileCard: () => React.createElement('div', { 'data-testid': 'share-profile' }) }))
vi.mock('@/components/master/ProfileCompleteCelebration', () => ({ ProfileCompleteCelebration: () => React.createElement('div') }))
vi.mock('@/components/master/MasterPromoCelebration', () => ({ MasterPromoCelebration: () => React.createElement('div') }))
vi.mock('@/components/shared/BookingCard', () => ({
  BookingCard: () => React.createElement('div', { 'data-testid': 'booking-card' }),
  BookingCardSkeleton: () => React.createElement('div', { 'data-testid': 'booking-skeleton' }),
}))
vi.mock('../MasterBreakdownTable', () => ({ MasterBreakdownTable: () => React.createElement('div', { 'data-testid': 'master-breakdown-table' }) }))

import { DashboardIndividual } from '../DashboardIndividual'
import { DashboardSalon } from '../DashboardSalon'

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

/** true when `a` appears before `b` in document order. */
const precedes = (a: Element, b: Element) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)

beforeEach(() => {
  vi.clearAllMocks()
  h.getMyProfile.mockResolvedValue({
    data: { data: { slug: 'me', profileType: 'INDIVIDUAL', profileCompleteness: 100, innVerified: false } },
  })
})

describe('DashboardIndividual — triage ordering', () => {
  const todayPending = [
    { id: 'b1', status: 'PENDING', serviceTitle: 'Стрижка', startsAt: NOW.toISOString(), endsAt: new Date(NOW.getTime() + 3_600_000).toISOString() },
  ]

  it('renders pending → «Сегодня» → occupancy → quick actions all ABOVE earnings', async () => {
    h.useBookings.mockReturnValue({ data: todayPending, isLoading: false })

    await act(async () => {
      render(<DashboardIndividual />, { wrapper })
    })

    const pending = screen.getByTestId('master-dashboard-pending-strip')
    const todayCard = screen.getByTestId('master-booking-b1')
    const statsGrid = screen.getByTestId('master-dashboard-stats')
    const quickActions = screen.getByTestId('master-dashboard-actions')
    const earnings = screen.getByRole('heading', { name: 'Заработок', level: 2 })

    // Core C3 requirement: act-now before how-am-I-doing.
    expect(precedes(pending, todayCard)).toBe(true)     // pending alert above today's appointments
    expect(precedes(todayCard, statsGrid)).toBe(true)   // «Сегодня» lifted above the occupancy grid
    expect(precedes(statsGrid, quickActions)).toBe(true)
    expect(precedes(quickActions, earnings)).toBe(true) // earnings pushed below the fold
    expect(precedes(todayCard, earnings)).toBe(true)    // today above earnings (was inverted before)
  })

  it('hides the pending strip when nothing awaits confirmation', async () => {
    h.useBookings.mockReturnValue({
      data: [{ id: 'b2', status: 'CONFIRMED', serviceTitle: 'Маникюр', startsAt: NOW.toISOString(), endsAt: new Date(NOW.getTime() + 3_600_000).toISOString() }],
      isLoading: false,
    })

    await act(async () => {
      render(<DashboardIndividual />, { wrapper })
    })

    expect(screen.queryByTestId('master-dashboard-pending-strip')).not.toBeInTheDocument()
    // «Сегодня» still renders (CONFIRMED is an active status) and stays above earnings.
    const todayCard = screen.getByTestId('master-booking-b2')
    const earnings = screen.getByRole('heading', { name: 'Заработок', level: 2 })
    expect(precedes(todayCard, earnings)).toBe(true)
  })
})

describe('DashboardSalon — triage ordering', () => {
  const salonStats = {
    totalBookings: 50, deltaBookingsPercent: 10,
    gmvKopecks: 5_000_000, deltaGmvPercent: 5,
    completedBookings: 40, completionRate: 80,
    avgRating: 4.8, reviewCount: 30,
    activeMasterCount: 3, uniqueClients: 25, noShowCount: 2,
    revenueTimeline: [], bookingTimeline: [], masters: [],
  }

  it('leads with operational content; «Динамика» earnings chart sits LAST', async () => {
    h.useSalonMasters.mockReturnValue({ data: [{ salonMasterId: 'sm1' }] })
    h.useSalonStats.mockReturnValue({ data: salonStats, isLoading: false })

    await act(async () => {
      render(<DashboardSalon />, { wrapper })
    })

    const statsGrid = screen.getByTestId('salon-dashboard-stats')
    const healthStrip = screen.getByTestId('salon-health-strip')
    const breakdown = screen.getByTestId('master-breakdown-table')
    const quickActions = screen.getByTestId('salon-dashboard-actions')
    const chart = screen.getByRole('heading', { name: 'Динамика', level: 2 })

    expect(precedes(statsGrid, chart)).toBe(true)
    expect(precedes(healthStrip, chart)).toBe(true)
    expect(precedes(breakdown, chart)).toBe(true)
    expect(precedes(quickActions, chart)).toBe(true) // earnings chart is now the LAST section
  })
})
