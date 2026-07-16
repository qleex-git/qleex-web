import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/hooks/useRequireAuth', () => ({ useRequireAuth: vi.fn() }))
vi.mock('@/stores/auth', () => ({ useAuthStore: vi.fn() }))
vi.mock('@/hooks/useBookings', () => ({
  useBookings: vi.fn(),
  useConfirmBooking: () => ({ mutate: vi.fn(), isPending: false }),
  useArriveBooking: () => ({ mutate: vi.fn(), isPending: false }),
  useCompleteBooking: () => ({ mutate: vi.fn(), isPending: false }),
  useNoShow: () => ({ mutate: vi.fn(), isPending: false }),
}))
vi.mock('@/hooks/useMasterStats', () => ({
  useMasterStats: vi.fn(),
}))
vi.mock('@/components/master/ProfileSetupCard', () => ({
  ProfileSetupCard: ({ profile }: { profile: { profileCompleteness?: number } | null }) =>
    React.createElement('div', { 'data-testid': 'profile-setup' }, profile ? `${profile.profileCompleteness ?? 0}%` : 'create'),
}))
vi.mock('@/components/master/ProfileCompleteCelebration', () => ({
  ProfileCompleteCelebration: ({ onDismiss }: { visible: boolean; onDismiss: () => void }) =>
    React.createElement('div', { 'data-testid': 'profile-complete-celebration', onClick: onDismiss }, 'Celebration'),
}))
vi.mock('@/hooks/useOnboardingCelebration', () => ({
  useOnboardingCelebration: vi.fn(),
}))
vi.mock('@/lib/api', () => ({
  mastersApi: { getEarnings: vi.fn(), getEarningsDaily: vi.fn(), exportEarningsCsv: vi.fn(), getMyProfile: vi.fn() },
  salonsApi: { getStats: vi.fn() },
  salonMastersApi: { list: vi.fn() },
}))
vi.mock('@/components/master/EarningsChart', () => ({
  EarningsChart: ({ data }: { data: unknown[] }) =>
    React.createElement('div', { 'data-testid': 'earnings-chart' }, `${data.length} bars`),
}))
vi.mock('@/components/master/PeriodSelector', () => ({
  PeriodSelector: ({ value }: { value: { label: string } }) =>
    React.createElement('div', { 'data-testid': 'period-selector' }, value.label),
  usePeriodSelector: () => ({
    preset: 'month' as const,
    period: { from: '2026-03-01', to: '2026-03-31', label: 'март 2026' },
    onChangePreset: vi.fn(),
    prev: vi.fn(),
    next: vi.fn(),
    isCurrentPeriod: true,
  }),
  // The dashboards now seed their period state from computePeriod (they own preset/offset).
  computePeriod: () => ({ from: '2026-03-01', to: '2026-03-31', label: 'март 2026' }),
}))
vi.mock('@/hooks/useSalonStats', () => ({
  useSalonStats: vi.fn(),
}))
vi.mock('@/hooks/useSalonMasters', () => ({
  useSalonMasters: vi.fn(),
}))

import DashboardPage from '../page'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useAuthStore } from '@/stores/auth'
import { useBookings } from '@/hooks/useBookings'
import { useMasterStats } from '@/hooks/useMasterStats'
import { mastersApi } from '@/lib/api'
import { useOnboardingCelebration } from '@/hooks/useOnboardingCelebration'
import { useSalonStats } from '@/hooks/useSalonStats'
import { useSalonMasters } from '@/hooks/useSalonMasters'

const mockUseRequireAuth = vi.mocked(useRequireAuth)
const mockUseAuthStore = vi.mocked(useAuthStore)
const mockUseBookings = vi.mocked(useBookings)
const mockUseMasterStats = vi.mocked(useMasterStats)
const mockGetMyProfile = vi.mocked(mastersApi.getMyProfile)
const mockUseOnboardingCelebration = vi.mocked(useOnboardingCelebration)
const mockUseSalonStats = vi.mocked(useSalonStats)
const mockUseSalonMasters = vi.mocked(useSalonMasters)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => vi.clearAllMocks())

const mockGetEarnings = vi.mocked(mastersApi.getEarnings)
const mockGetEarningsDaily = vi.mocked(mastersApi.getEarningsDaily)

function setupMasterMocks(profileType: 'INDIVIDUAL' | 'SALON_OWNER' = 'INDIVIDUAL') {
  mockUseRequireAuth.mockReturnValue(true as never)
  mockUseAuthStore.mockReturnValue({ user: { id: 'u1', role: 'MASTER', name: 'Анна' } } as never)
  mockUseBookings.mockReturnValue({ data: [], isLoading: false } as never)
  mockUseMasterStats.mockReturnValue({ data: undefined } as never)
  mockUseOnboardingCelebration.mockReturnValue({ visible: false, dismiss: vi.fn() })
  mockGetMyProfile.mockResolvedValue({ data: { success: true, data: { profileType } } } as never)
  mockGetEarnings.mockResolvedValue({ data: { success: true, data: {
    total: 5000, totalKopecks: 500000, platformFee: 500, platformFeeKopecks: 50000,
    payout: 4500, payoutKopecks: 450000, bookingsCount: 3, avgCheckRubles: 1666,
  } } } as never)
  mockGetEarningsDaily.mockResolvedValue({ data: { success: true, data: [] } } as never)
  mockUseSalonStats.mockReturnValue({ data: undefined, isLoading: false } as never)
  mockUseSalonMasters.mockReturnValue({ data: [] } as never)
}

describe('Master Dashboard Page', () => {
  it('returns null when not authenticated', async () => {
    mockUseRequireAuth.mockReturnValue(false as never)
    mockUseAuthStore.mockReturnValue({ user: null } as never)
    mockUseBookings.mockReturnValue({ data: [], isLoading: false } as never)
    mockUseMasterStats.mockReturnValue({ data: undefined } as never)
    mockUseOnboardingCelebration.mockReturnValue({ visible: false, dismiss: vi.fn() })

    const { container } = await act(async () =>
      render(<DashboardPage />, { wrapper })
    )

    expect(container.innerHTML).toBe('')
  })

  it('shows "Доступ только для мастеров" for CLIENT role', async () => {
    mockUseRequireAuth.mockReturnValue(true as never)
    mockUseAuthStore.mockReturnValue({ user: { role: 'CLIENT' } } as never)
    mockUseBookings.mockReturnValue({ data: [], isLoading: false } as never)
    mockUseMasterStats.mockReturnValue({ data: undefined } as never)
    mockUseOnboardingCelebration.mockReturnValue({ visible: false, dismiss: vi.fn() })

    await act(async () => {
      render(<DashboardPage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByText(/Доступ только для мастеров/i)).toBeInTheDocument()
    })
  })

  it('renders DashboardIndividual for INDIVIDUAL profileType', async () => {
    setupMasterMocks('INDIVIDUAL')

    await act(async () => {
      render(<DashboardPage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Дашборд/i })).toBeInTheDocument()
    })
    // Should not show salon heading
    expect(screen.queryByText('Дашборд салона')).not.toBeInTheDocument()
  })

  it('renders DashboardSalon for SALON_OWNER profileType', async () => {
    setupMasterMocks('SALON_OWNER')
    mockUseSalonMasters.mockReturnValue({ data: [{ id: 'm1', displayName: 'Анна' }] } as never)
    mockUseSalonStats.mockReturnValue({
      data: {
        meta: { generatedAt: '', periodFrom: '2026-03-01', periodTo: '2026-03-31', comparisonPeriodFrom: null, comparisonPeriodTo: null },
        activeMasterCount: 1,
        totalBookings: 10,
        completedBookings: 8,
        completionRate: 80,
        noShowCount: 1,
        deltaBookingsPercent: 25,
        deltaGmvPercent: 15,
        gmvKopecks: 100000,
        platformFeeKopecks: 10000,
        uniqueClients: 5,
        avgRating: 4.5,
        reviewCount: 3,
        bookingTimeline: [],
        revenueTimeline: [],
        masters: [],
      },
      isLoading: false,
    } as never)

    await act(async () => {
      render(<DashboardPage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByText('Дашборд салона')).toBeInTheDocument()
    })
    // Should not show individual heading
    expect(screen.queryByTestId('master-dashboard-heading')).not.toBeInTheDocument()
  })

  it('renders enhanced stats grid with 4 cards', async () => {
    setupMasterMocks()
    mockUseMasterStats.mockReturnValue({
      data: {
        totalBookings: 20,
        completedBookings: 15,
        cancelledByClient: 2,
        cancelledByMaster: 1,
        noShowCount: 0,
        averageRating: 4.8,
        reviewCount: 10,
        completionRate: 88,
        memberSinceDays: 100,
        profileCompleteness: 80,
      },
    } as never)

    await act(async () => {
      render(<DashboardPage />, { wrapper })
    })

    await waitFor(() => {
      const statsGrid = screen.getByTestId('master-dashboard-stats')
      expect(statsGrid).toBeInTheDocument()
      expect(screen.getByText('Завершено')).toBeInTheDocument()
      expect(screen.getByText('Рейтинг')).toBeInTheDocument()
    })
  })

  it('renders completeness widget when < 100', async () => {
    setupMasterMocks()
    mockUseMasterStats.mockReturnValue({
      data: { profileCompleteness: 55, completedBookings: 0, averageRating: null, reviewCount: 0 },
    } as never)
    mockGetMyProfile.mockResolvedValue({
      data: {
        success: true,
        data: {
          id: 'm1', displayName: 'Анна', city: 'Москва', services: [], schedule: [],
          portfolio: [], badges: [], createdAt: '2025-01-01T00:00:00Z',
        },
      },
    } as never)

    await act(async () => {
      render(<DashboardPage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByTestId('profile-setup')).toBeInTheDocument()
    })
  })

  it('shows avg check stat card', async () => {
    setupMasterMocks()

    await act(async () => {
      render(<DashboardPage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByText('Средний чек')).toBeInTheDocument()
    })
  })

  it('renders export button', async () => {
    setupMasterMocks()

    await act(async () => {
      render(<DashboardPage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByTestId('earnings-export-btn')).toBeInTheDocument()
    })
  })

  it('renders period selector', async () => {
    setupMasterMocks()

    await act(async () => {
      render(<DashboardPage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByTestId('period-selector')).toBeInTheDocument()
    })
  })

  it('shows celebration instead of completeness when visible', async () => {
    setupMasterMocks()
    mockUseOnboardingCelebration.mockReturnValue({ visible: true, dismiss: vi.fn() })
    mockUseMasterStats.mockReturnValue({
      data: { profileCompleteness: 100, completedBookings: 0, averageRating: null, reviewCount: 0 },
    } as never)

    await act(async () => {
      render(<DashboardPage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByTestId('profile-complete-celebration')).toBeInTheDocument()
    })
    expect(screen.queryByTestId('profile-setup')).not.toBeInTheDocument()
  })
})

describe('DashboardSalon', () => {
  it('shows empty state when no salon masters', async () => {
    setupMasterMocks('SALON_OWNER')
    mockUseSalonMasters.mockReturnValue({ data: [] } as never)

    await act(async () => {
      render(<DashboardPage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByText('Добавьте мастеров в салон')).toBeInTheDocument()
      expect(screen.getByText('Перейти к мастерам')).toBeInTheDocument()
    })
  })

  it('renders salon stat cards with values', async () => {
    setupMasterMocks('SALON_OWNER')
    mockUseSalonMasters.mockReturnValue({ data: [{ id: 'm1', displayName: 'Анна' }] } as never)
    mockUseSalonStats.mockReturnValue({
      data: {
        meta: { generatedAt: '', periodFrom: '2026-03-01', periodTo: '2026-03-31', comparisonPeriodFrom: null, comparisonPeriodTo: null },
        activeMasterCount: 2,
        totalBookings: 50,
        completedBookings: 40,
        completionRate: 80,
        noShowCount: 2,
        deltaBookingsPercent: 10,
        deltaGmvPercent: 15,
        gmvKopecks: 500000,
        platformFeeKopecks: 50000,
        uniqueClients: 20,
        avgRating: 4.8,
        reviewCount: 30,
        bookingTimeline: [{ date: '2026-03-15', value: 5 }],
        revenueTimeline: [{ date: '2026-03-15', value: 100000 }],
        masters: [
          { salonMasterId: 'm1', displayName: 'Анна', avatarUrl: null, totalBookings: 30, completedBookings: 25, completionRate: 83, gmvKopecks: 300000, avgRating: 4.9, reviewCount: 20, uniqueClients: 15 },
          { salonMasterId: 'm2', displayName: 'Мария', avatarUrl: null, totalBookings: 20, completedBookings: 15, completionRate: 75, gmvKopecks: 200000, avgRating: 4.6, reviewCount: 10, uniqueClients: 10 },
        ],
      },
      isLoading: false,
    } as never)

    await act(async () => {
      render(<DashboardPage />, { wrapper })
    })

    await waitFor(() => {
      const statsGrid = screen.getByTestId('salon-dashboard-stats')
      expect(statsGrid).toBeInTheDocument()
      expect(screen.getByText('50')).toBeInTheDocument() // totalBookings
      expect(screen.getByText('40')).toBeInTheDocument() // completedBookings
    })
  })

  it('renders health strip with counts', async () => {
    setupMasterMocks('SALON_OWNER')
    mockUseSalonMasters.mockReturnValue({ data: [{ id: 'm1', displayName: 'Анна' }] } as never)
    mockUseSalonStats.mockReturnValue({
      data: {
        meta: { generatedAt: '', periodFrom: '2026-03-01', periodTo: '2026-03-31', comparisonPeriodFrom: null, comparisonPeriodTo: null },
        activeMasterCount: 2,
        totalBookings: 10,
        completedBookings: 8,
        completionRate: null,
        noShowCount: 1,
        deltaBookingsPercent: null,
        deltaGmvPercent: null,
        gmvKopecks: 100000,
        platformFeeKopecks: 10000,
        uniqueClients: 5,
        avgRating: null,
        reviewCount: 0,
        bookingTimeline: [],
        revenueTimeline: [],
        masters: [],
      },
      isLoading: false,
    } as never)

    await act(async () => {
      render(<DashboardPage />, { wrapper })
    })

    await waitFor(() => {
      const strip = screen.getByTestId('salon-health-strip')
      expect(strip).toBeInTheDocument()
      expect(strip.textContent).toContain('2 мастеров')
      expect(strip.textContent).toContain('5 клиентов')
      expect(strip.textContent).toContain('1 неявок')
    })
  })

  it('shows null completion rate as "мало данных"', async () => {
    setupMasterMocks('SALON_OWNER')
    mockUseSalonMasters.mockReturnValue({ data: [{ id: 'm1', displayName: 'Анна' }] } as never)
    mockUseSalonStats.mockReturnValue({
      data: {
        meta: { generatedAt: '', periodFrom: '2026-03-01', periodTo: '2026-03-31', comparisonPeriodFrom: null, comparisonPeriodTo: null },
        activeMasterCount: 1,
        totalBookings: 5,
        completedBookings: 3,
        completionRate: null,
        noShowCount: 0,
        deltaBookingsPercent: null,
        deltaGmvPercent: null,
        gmvKopecks: 50000,
        platformFeeKopecks: 5000,
        uniqueClients: 3,
        avgRating: null,
        reviewCount: 0,
        bookingTimeline: [],
        revenueTimeline: [],
        masters: [],
      },
      isLoading: false,
    } as never)

    await act(async () => {
      render(<DashboardPage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByText('мало данных')).toBeInTheDocument()
    })
  })
})
