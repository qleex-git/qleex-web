import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const mockReplace = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace, push: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/hooks/useMasters', () => ({
  useMasterBySlug: vi.fn(),
  useMasterSlots: vi.fn().mockReturnValue({ data: [], isLoading: false }),
}))
vi.mock('@/hooks/useReviews', () => ({
  useMasterReviews: vi.fn(),
}))
vi.mock('@/hooks/useBookings', () => ({
  useCreateBooking: vi.fn().mockReturnValue({ mutate: vi.fn(), isPending: false }),
}))
vi.mock('@/hooks/usePayment', () => ({
  usePayment: vi.fn().mockReturnValue({ startPayment: vi.fn(), isPaying: false }),
}))
vi.mock('@/stores/auth', () => ({
  useAuthStore: vi.fn().mockReturnValue({ accessToken: null }),
}))
vi.mock('@/lib/analytics', () => ({
  track: vi.fn(),
}))
vi.mock('@/lib/haptics', () => ({
  hapticSuccess: vi.fn(),
}))
vi.mock('@/lib/focus', () => ({
  restoreFocus: vi.fn(),
}))
vi.mock('@/lib/motion', () => ({
  stepEnter: vi.fn().mockReturnValue({}),
}))

import { MasterProfileClient } from '../client'
import { useMasterBySlug } from '@/hooks/useMasters'
import { useMasterReviews } from '@/hooks/useReviews'
import { track } from '@/lib/analytics'
import type { MasterProfile } from '@/types/api'

const mockUseMasterBySlug = vi.mocked(useMasterBySlug)
const mockUseMasterReviews = vi.mocked(useMasterReviews)
const mockTrack = vi.mocked(track)

const masterData = {
  id: 'm1',
  userId: 'u1',
  displayName: 'Анна',
  avatarUrl: undefined,
  bio: 'Мастер маникюра',
  city: 'Москва',
  active: true,
  cancellationWindowHours: 24,
  timezone: 'Europe/Moscow',
  services: [{ id: 's1', title: 'Маникюр', price: 1500, durationMinutes: 60, active: true, sortOrder: 0, autoConfirm: false, variants: [], hasIntakeForm: false }],
  schedule: [{ id: 'sch1', dayOfWeek: 'MONDAY', startTime: '09:00', endTime: '18:00' }],
  portfolio: [],
  averageRating: 4.5,
  reviewCount: 10,
  premium: false,
  salonId: null,
  salonName: null,
  createdAt: '2025-01-01T00:00:00Z',
  slug: 'anna-nails',
  badges: [],
  profileCompleteness: 80,
  bufferMinutes: 0,
  onVacation: false,
  favoritesCount: 0, profileType: 'INDIVIDUAL',
  minAdvanceMinutes: 120,
  maxAdvanceDays: 90,
  precisionLevel: 'NONE',
}

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  mockUseMasterReviews.mockReturnValue({ data: [] } as never)
})

describe('MasterProfileClient', () => {
  it('renders master profile from initialMaster', () => {
    mockUseMasterBySlug.mockReturnValue({ data: masterData } as never)

    render(<MasterProfileClient initialMaster={masterData as unknown as MasterProfile} slug="anna-nails" />, { wrapper })

    expect(screen.getByText('Анна')).toBeInTheDocument()
  })

  it('shows fallback when master query returns null', () => {
    mockUseMasterBySlug.mockReturnValue({ data: null } as never)

    render(<MasterProfileClient initialMaster={masterData as unknown as MasterProfile} slug="anna-nails" />, { wrapper })

    // Falls back to initialMaster
    expect(screen.getByText('Анна')).toBeInTheDocument()
  })

  it('redirects when master.slug !== slug', async () => {
    const masterWithNewSlug = { ...masterData, slug: 'anna-new' }
    mockUseMasterBySlug.mockReturnValue({ data: masterWithNewSlug } as never)

    render(<MasterProfileClient initialMaster={masterData as unknown as MasterProfile} slug="anna-nails" />, { wrapper })

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/m/anna-new')
    })
  })

  it('does not redirect when master.slug === slug (no loop)', () => {
    mockUseMasterBySlug.mockReturnValue({ data: masterData } as never)

    render(<MasterProfileClient initialMaster={masterData as unknown as MasterProfile} slug="anna-nails" />, { wrapper })

    expect(mockReplace).not.toHaveBeenCalled()
  })

  it('does not redirect when master.slug is undefined', () => {
    const masterNoSlug = { ...masterData, slug: undefined }
    mockUseMasterBySlug.mockReturnValue({ data: masterNoSlug } as never)

    render(<MasterProfileClient initialMaster={masterNoSlug as unknown as MasterProfile} slug="anna-nails" />, { wrapper })

    expect(mockReplace).not.toHaveBeenCalled()
  })

  it('fetches reviews with master id', () => {
    mockUseMasterBySlug.mockReturnValue({ data: masterData } as never)

    render(<MasterProfileClient initialMaster={masterData as unknown as MasterProfile} slug="anna-nails" />, { wrapper })

    expect(mockUseMasterReviews).toHaveBeenCalledWith('m1')
  })

  it('tracks master_profile_viewed with source: vanity', async () => {
    mockUseMasterBySlug.mockReturnValue({ data: masterData } as never)

    render(<MasterProfileClient initialMaster={masterData as unknown as MasterProfile} slug="anna-nails" />, { wrapper })

    await waitFor(() => {
      expect(mockTrack).toHaveBeenCalledWith('master_profile_viewed', expect.objectContaining({
        masterId: 'm1',
        source: 'vanity',
      }))
    })
  })

  it('tracks only once on re-render', async () => {
    mockUseMasterBySlug.mockReturnValue({ data: masterData } as never)

    const { rerender } = render(
      <MasterProfileClient initialMaster={masterData as unknown as MasterProfile} slug="anna-nails" />,
      { wrapper },
    )

    rerender(<MasterProfileClient initialMaster={masterData as unknown as MasterProfile} slug="anna-nails" />)

    await waitFor(() => {
      const viewCalls = mockTrack.mock.calls.filter(([name]) => name === 'master_profile_viewed')
      expect(viewCalls).toHaveLength(1)
    })
  })

  it('tracks slug_redirected event on redirect', async () => {
    const masterWithNewSlug = { ...masterData, slug: 'anna-new' }
    mockUseMasterBySlug.mockReturnValue({ data: masterWithNewSlug } as never)

    render(<MasterProfileClient initialMaster={masterData as unknown as MasterProfile} slug="anna-nails" />, { wrapper })

    await waitFor(() => {
      expect(mockTrack).toHaveBeenCalledWith('slug_redirected', {
        from: 'anna-nails',
        to: 'anna-new',
        masterId: 'm1',
      })
    })
  })

  it('passes initialData to useMasterBySlug for instant render', () => {
    mockUseMasterBySlug.mockReturnValue({ data: masterData } as never)

    render(<MasterProfileClient initialMaster={masterData as unknown as MasterProfile} slug="anna-nails" />, { wrapper })

    expect(mockUseMasterBySlug).toHaveBeenCalledWith('anna-nails', masterData)
  })
})
