import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import React, { Suspense } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/hooks/useMasters', () => ({
  useMaster: vi.fn(),
  useMasterSlots: vi.fn().mockReturnValue({ data: [], isLoading: false }),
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

import MasterProfilePage from '../page'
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
}

async function renderPage() {
  await act(async () => {
    render(
      <Suspense fallback={<div>Loading...</div>}>
        <MasterProfilePage params={Promise.resolve({ id: 'm1' })} />
      </Suspense>,
      { wrapper }
    )
  })
}

describe('MasterProfilePage', () => {
  it('shows "Мастер не найден" when master not found', async () => {
    mockUseMaster.mockReturnValue({ data: undefined, isLoading: false, error: new Error('not found') } as never)
    mockUseMasterReviews.mockReturnValue({ data: [] } as never)

    await renderPage()

    await waitFor(() => {
      expect(screen.getByText('Мастер не найден')).toBeInTheDocument()
    })
  })

  it('renders master name', async () => {
    mockUseMaster.mockReturnValue({ data: masterData, isLoading: false, error: null } as never)
    mockUseMasterReviews.mockReturnValue({ data: [] } as never)

    await renderPage()

    await waitFor(() => {
      expect(screen.getByText('Мария')).toBeInTheDocument()
    })
  })

  it('shows "Записаться" button', async () => {
    mockUseMaster.mockReturnValue({ data: masterData, isLoading: false, error: null } as never)
    mockUseMasterReviews.mockReturnValue({ data: [] } as never)

    await renderPage()

    await waitFor(() => {
      expect(screen.getByText('Записаться')).toBeInTheDocument()
    })
  })

  it('renders service title "Маникюр"', async () => {
    mockUseMaster.mockReturnValue({ data: masterData, isLoading: false, error: null } as never)
    mockUseMasterReviews.mockReturnValue({ data: [] } as never)

    await renderPage()

    await waitFor(() => {
      expect(screen.getByText('Маникюр')).toBeInTheDocument()
    })
  })
})
