import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/hooks/useRequireAuth', () => ({ useRequireAuth: vi.fn() }))
vi.mock('@/stores/auth', () => ({ useAuthStore: vi.fn() }))
vi.mock('@/hooks/useBookings', () => ({
  useBookings: vi.fn(),
  useConfirmBooking: () => ({ mutate: vi.fn(), isPending: false }),
  useCompleteBooking: () => ({ mutate: vi.fn(), isPending: false }),
}))
vi.mock('@/hooks/useMasterStats', () => ({
  useMasterStats: vi.fn(),
}))
vi.mock('@/components/master/ProfileCompleteness', () => ({
  ProfileCompleteness: ({ completeness }: { completeness: number }) =>
    React.createElement('div', { 'data-testid': 'profile-completeness' }, `${completeness}%`),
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
}))

import DashboardPage from '../page'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useAuthStore } from '@/stores/auth'
import { useBookings } from '@/hooks/useBookings'
import { useMasterStats } from '@/hooks/useMasterStats'
import { mastersApi } from '@/lib/api'
import { useOnboardingCelebration } from '@/hooks/useOnboardingCelebration'

const mockUseRequireAuth = vi.mocked(useRequireAuth)
const mockUseAuthStore = vi.mocked(useAuthStore)
const mockUseBookings = vi.mocked(useBookings)
const mockUseMasterStats = vi.mocked(useMasterStats)
const mockGetMyProfile = vi.mocked(mastersApi.getMyProfile)
const mockUseOnboardingCelebration = vi.mocked(useOnboardingCelebration)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => vi.clearAllMocks())

const mockGetEarnings = vi.mocked(mastersApi.getEarnings)
const mockGetEarningsDaily = vi.mocked(mastersApi.getEarningsDaily)

function setupMasterMocks() {
  mockUseRequireAuth.mockReturnValue(true as never)
  mockUseAuthStore.mockReturnValue({ user: { id: 'u1', role: 'MASTER', name: 'Анна' } } as never)
  mockUseBookings.mockReturnValue({ data: [], isLoading: false } as never)
  mockUseMasterStats.mockReturnValue({ data: undefined } as never)
  mockUseOnboardingCelebration.mockReturnValue({ visible: false, dismiss: vi.fn() })
  mockGetMyProfile.mockResolvedValue({ data: { success: true, data: undefined } } as never)
  mockGetEarnings.mockResolvedValue({ data: { success: true, data: {
    total: 5000, totalKopecks: 500000, platformFee: 500, platformFeeKopecks: 50000,
    payout: 4500, payoutKopecks: 450000, bookingsCount: 3, avgCheckRubles: 1666,
  } } } as never)
  mockGetEarningsDaily.mockResolvedValue({ data: { success: true, data: [] } } as never)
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

  it('renders "Дашборд" heading for MASTER role', async () => {
    setupMasterMocks()

    await act(async () => {
      render(<DashboardPage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Дашборд/i })).toBeInTheDocument()
    })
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
      expect(screen.getByText('Завершено всего')).toBeInTheDocument()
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
      expect(screen.getByTestId('profile-completeness')).toBeInTheDocument()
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
    expect(screen.queryByTestId('profile-completeness')).not.toBeInTheDocument()
  })
})
