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
let mockGuestMasters: { id: string; displayName: string; city: string; slug?: string }[] | undefined
vi.mock('@/hooks/useFavorites', () => ({
  useFavoritesListEnriched: () => ({ data: mockFavorites, isLoading: mockIsLoading }),
  useGuestFavoriteMasters: () => ({ data: mockGuestMasters, isLoading: false }),
  useFavoriteIds: () => ({ data: new Set<string>() }),
  useToggleFavorite: () => ({ mutate: vi.fn() }),
}))

vi.mock('@/hooks/useBookings', () => ({
  useBookings: () => ({ data: undefined }),
}))

let mockIsAuthenticated = true
let mockHydrated = true
vi.mock('@/stores/auth', () => ({
  useAuthStore: vi.fn((selector: (s: { isAuthenticated: boolean; hydrated: boolean }) => unknown) =>
    selector({ isAuthenticated: mockIsAuthenticated, hydrated: mockHydrated })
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
  mockIsAuthenticated = true
  mockHydrated = true
  mockGuestMasters = []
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

  it('renders nothing until the auth store has rehydrated (no guest-view flash)', () => {
    mockHydrated = false
    const { container } = render(<FavoritesPage />)
    expect(container.innerHTML).toBe('')
  })

  describe('anonymous visitor', () => {
    beforeEach(() => {
      mockIsAuthenticated = false
    })

    it('shows the guest picks instead of bouncing to auth', () => {
      mockGuestMasters = [{ id: 'm1', displayName: 'Мария', city: 'Москва' }]
      render(<FavoritesPage />)
      expect(screen.getByTestId('guest-favorites-list')).toBeInTheDocument()
      expect(screen.getByText('Мария')).toBeInTheDocument()
    })

    it('nudges (does not force) sign-in when there are guest picks', () => {
      mockGuestMasters = [{ id: 'm1', displayName: 'Мария', city: 'Москва' }]
      render(<FavoritesPage />)
      expect(screen.getByTestId('guest-favorites-signin')).toBeInTheDocument()
    })

    it('shows the same empty state when nothing is saved', () => {
      mockGuestMasters = []
      render(<FavoritesPage />)
      expect(screen.getByTestId('favorites-empty')).toBeInTheDocument()
      expect(screen.queryByTestId('guest-favorites-nudge')).not.toBeInTheDocument()
    })
  })
})
