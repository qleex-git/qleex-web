import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import type { FavoriteMasterCard } from '@/types/api'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/favorites',
  useSearchParams: () => new URLSearchParams(),
}))

let mockIsReady = true
vi.mock('@/hooks/useRequireAuth', () => ({
  useRequireAuth: () => mockIsReady,
}))

let mockFavorites: FavoriteMasterCard[] | undefined
let mockIsLoading = false
vi.mock('@/hooks/useFavorites', () => ({
  useFavoritesListEnriched: () => ({ data: mockFavorites, isLoading: mockIsLoading }),
  useFavoriteIds: () => ({ data: new Set<string>() }),
  useToggleFavorite: () => ({ mutate: vi.fn() }),
}))

vi.mock('@/hooks/useBookings', () => ({
  useBookings: () => ({ data: undefined }),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: vi.fn((selector: (s: { isAuthenticated: boolean }) => unknown) =>
    selector({ isAuthenticated: true })
  ),
}))

vi.mock('@/lib/analytics', () => ({
  track: vi.fn(),
}))

vi.mock('@/components/shared/MotionProvider', () => ({
  useMotion: () => ({ motionOK: true, reduced: false, enabled: true, slowConnection: false }),
}))

import FavoritesPage from '../page'

beforeEach(() => {
  mockFavorites = undefined
  mockIsLoading = false
  mockIsReady = true
})

describe('FavoritesPage', () => {
  it('shows empty state when no favorites', () => {
    mockFavorites = []
    render(<FavoritesPage />)
    expect(screen.getByTestId('favorites-empty')).toBeInTheDocument()
    expect(screen.getByText('Найти мастера')).toBeInTheDocument()
  })

  it('renders master cards when favorites exist', () => {
    mockFavorites = [
      {
        master: {
          id: 'm1',
          displayName: 'Мария',
          bio: undefined,
          city: 'Москва',
          reviewCount: 0,
          premium: false,
          featured: false,
          badges: [],
          services: [],
          onVacation: false,
          favoritesCount: 0, profileType: 'INDIVIDUAL',
        },
        lastBookedServiceTitle: undefined,
        lastBookedServiceId: undefined,
        lastBookedAt: undefined,
        completedBookingsCount: 0,
        canBookAgain: false,
        favoritedAt: '2026-03-01T00:00:00Z',
      } as unknown as FavoriteMasterCard,
    ]
    render(<FavoritesPage />)
    expect(screen.getByText('Мария')).toBeInTheDocument()
  })

  it('returns null when not ready', () => {
    mockIsReady = false
    const { container } = render(<FavoritesPage />)
    expect(container.innerHTML).toBe('')
  })
})
