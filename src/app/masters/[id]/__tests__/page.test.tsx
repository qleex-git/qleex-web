import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/hooks/useMasters', () => ({
  useMaster: vi.fn(),
  useMasterBySlug: vi.fn().mockReturnValue({ data: undefined, isLoading: false }),
  useMasterSlots: vi.fn().mockReturnValue({ data: [], isLoading: false }),
  useNextSlot: vi.fn().mockReturnValue({ data: null }),
}))
vi.mock('@/hooks/useReviews', () => ({
  useMasterReviews: vi.fn(),
}))
vi.mock('@/lib/analytics', () => ({
  track: vi.fn(),
}))
vi.mock('@/hooks/useMediaQuery', () => ({
  useMediaQuery: () => false,
}))
vi.mock('@/lib/focus', () => ({
  restoreFocus: vi.fn(),
}))
vi.mock('@/lib/haptics', () => ({
  hapticSuccess: vi.fn(),
}))
vi.mock('@/hooks/useViewerContext', () => ({
  useViewerContext: () => ({ data: undefined }),
}))
vi.mock('@/hooks/usePublicAvailability', () => ({
  usePublicAvailability: () => ({ data: [] }),
}))
vi.mock('@/hooks/useBookingIntent', () => ({
  useBookingIntent: () => ({ trackIntent: vi.fn(), dismissIntent: vi.fn(), clearRef: vi.fn() }),
}))
vi.mock('@/hooks/useCards', () => ({
  useCards: () => ({ data: [], isLoading: false }),
}))

import { MasterDetailClient } from '../client'
import { useMaster } from '@/hooks/useMasters'
import { useMasterReviews } from '@/hooks/useReviews'

const mockUseMaster = vi.mocked(useMaster)
const mockUseMasterReviews = vi.mocked(useMasterReviews)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => vi.clearAllMocks())

const masterData = {
  id: 'm1',
  userId: 'u1',
  displayName: 'Мария',
  avatarUrl: null,
  bio: 'Опытный мастер',
  city: 'Москва',
  isActive: true,
  cancellationWindowHours: 24,
  timezone: 'Europe/Moscow',
  services: [{ id: 's1', title: 'Маникюр', price: 1500, durationMinutes: 60, active: true, sortOrder: 0, autoConfirm: false }],
  schedule: [{ dayOfWeek: 'MONDAY', startTime: '09:00', endTime: '18:00' }],
  portfolio: [],
  averageRating: 4.5,
  reviewCount: 10,
  premium: false,
  salonId: null,
  salonName: null,
  createdAt: '2025-01-01T00:00:00Z',
  badges: [],
  profileCompleteness: 80,
  bufferMinutes: 0,
  active: true,
  slug: null,
}

describe('MasterDetailClient', () => {
  it('renders master name from initialData', async () => {
    mockUseMaster.mockReturnValue({ data: masterData, isLoading: false, error: null } as never)
    mockUseMasterReviews.mockReturnValue({ data: [] } as never)

    render(<MasterDetailClient id="m1" initialData={masterData as never} />, { wrapper })

    await waitFor(() => {
      expect(screen.getByText('Мария')).toBeInTheDocument()
    })
  })

  it('shows "Записаться" button', async () => {
    mockUseMaster.mockReturnValue({ data: masterData, isLoading: false, error: null } as never)
    mockUseMasterReviews.mockReturnValue({ data: [] } as never)

    render(<MasterDetailClient id="m1" initialData={masterData as never} />, { wrapper })

    await waitFor(() => {
      expect(screen.getByTestId('master-profile-book-btn')).toBeInTheDocument()
    })
  })

  it('renders service title', async () => {
    mockUseMaster.mockReturnValue({ data: masterData, isLoading: false, error: null } as never)
    mockUseMasterReviews.mockReturnValue({ data: [] } as never)

    render(<MasterDetailClient id="m1" initialData={masterData as never} />, { wrapper })

    await waitFor(() => {
      expect(screen.getAllByText('Маникюр').length).toBeGreaterThanOrEqual(1)
    })
  })
})
