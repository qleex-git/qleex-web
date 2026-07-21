import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'

const mockPush = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/masters/m1',
  useSearchParams: () => new URLSearchParams(),
}))

const mockMutate = vi.fn()
let mockFavoriteIds = new Set<string>()
let mockIsAuthenticated = true

vi.mock('@/stores/auth', () => ({
  useAuthStore: vi.fn((selector: (s: { isAuthenticated: boolean }) => unknown) =>
    selector({ isAuthenticated: mockIsAuthenticated })
  ),
}))

let mockGuestCapReached = false
vi.mock('@/hooks/useFavorites', () => ({
  useFavoriteIds: () => ({ data: mockFavoriteIds }),
  useToggleFavorite: () => ({ mutate: mockMutate, guestCapReached: mockGuestCapReached }),
}))

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
}))

import { FavoriteButton } from '../FavoriteButton'
import { useAuthSheetStore } from '@/stores/auth-sheet'
import { toast } from 'sonner'

beforeEach(() => {
  vi.mocked(toast.success).mockClear()
  vi.mocked(toast.error).mockClear()
  mockPush.mockClear()
  mockMutate.mockClear()
  mockFavoriteIds = new Set()
  mockIsAuthenticated = true
  mockGuestCapReached = false
  useAuthSheetStore.setState({ open: false, onComplete: null, registrationContext: 'CLIENT' })
})

describe('FavoriteButton', () => {
  it('renders with correct test id', () => {
    render(<FavoriteButton masterId="m1" />)
    expect(screen.getByTestId('favorite-btn-m1')).toBeInTheDocument()
  })

  it('has add label when not favorited', () => {
    render(<FavoriteButton masterId="m1" />)
    expect(screen.getByLabelText('Добавить в избранное')).toBeInTheDocument()
  })

  it('has remove label when favorited', () => {
    mockFavoriteIds = new Set(['m1'])
    render(<FavoriteButton masterId="m1" />)
    expect(screen.getByLabelText('Убрать из избранного')).toBeInTheDocument()
  })

  it('calls toggle.mutate on click', async () => {
    const user = userEvent.setup()
    render(<FavoriteButton masterId="m1" source="profile" />)
    await user.click(screen.getByTestId('favorite-btn-m1'))
    expect(mockMutate).toHaveBeenCalledWith({ masterId: 'm1', isFavorite: false, source: 'profile' })
  })

  // ── Guest favourites (supersedes the old "late-auth restore") ──────────────
  //
  // The previous design treated an anonymous heart-tap as an *intent*: open the
  // auth sheet, and after login favourite the master — carefully NOT as a blind
  // toggle, because re-firing on an account that already had the master would
  // REMOVE it. Guest favourites subsume that intent rather than compete with it:
  // the tap now persists locally and immediately, and the login-time merge is
  // the generalised (N-master) version of the same non-destructive rule — union
  // only, never a toggle. The two invariants the old tests protected are still
  // enforced, one layer down, in useFavorites/guest-favorites:
  //   * the intent survives the login          → merge-on-login tests
  //   * an already-favourited master is intact → "does NOT toggle off" tests
  describe('anonymous heart tap', () => {
    it('toggles (into guest storage) instead of demanding auth first', async () => {
      mockIsAuthenticated = false
      const user = userEvent.setup()
      render(<FavoriteButton masterId="m1" source="profile" />)
      await user.click(screen.getByTestId('favorite-btn-m1'))

      // The button no longer branches on auth — useToggleFavorite routes an
      // anonymous toggle to localStorage and an authenticated one to the API.
      expect(mockMutate).toHaveBeenCalledWith({ masterId: 'm1', isFavorite: false, source: 'profile' })
    })

    it('does not open the auth sheet — saving is no longer gated on signing in', async () => {
      mockIsAuthenticated = false
      const user = userEvent.setup()
      render(<FavoriteButton masterId="m1" />)
      await user.click(screen.getByTestId('favorite-btn-m1'))

      expect(useAuthSheetStore.getState().open).toBe(false)
      expect(mockPush).not.toHaveBeenCalled()
    })

    it('reflects a guest favourite in the label', () => {
      mockIsAuthenticated = false
      mockFavoriteIds = new Set(['m1'])
      render(<FavoriteButton masterId="m1" />)
      expect(screen.getByLabelText('Убрать из избранного')).toBeInTheDocument()
    })

    it('un-favouriting a guest pick sends isFavorite: true (a removal, not a re-add)', async () => {
      mockIsAuthenticated = false
      mockFavoriteIds = new Set(['m1'])
      const user = userEvent.setup()
      render(<FavoriteButton masterId="m1" />)
      await user.click(screen.getByTestId('favorite-btn-m1'))
      expect(mockMutate).toHaveBeenCalledWith({ masterId: 'm1', isFavorite: true, source: 'card' })
    })

    it('does not claim "added" when the guest cap refused the add', async () => {
      mockIsAuthenticated = false
      mockGuestCapReached = true
      const user = userEvent.setup()
      render(<FavoriteButton masterId="m1" />)
      await user.click(screen.getByTestId('favorite-btn-m1'))
      expect(toast.success).not.toHaveBeenCalled()
    })

    it('does not favourite anything on mount', async () => {
      mockIsAuthenticated = false
      render(<FavoriteButton masterId="m1" />)
      await waitFor(() => expect(screen.getByTestId('favorite-btn-m1')).toBeInTheDocument())
      expect(mockMutate).not.toHaveBeenCalled()
    })
  })

  it('stops event propagation', async () => {
    const parentClick = vi.fn()
    const user = userEvent.setup()
    render(
      // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events
      <div onClick={parentClick}>
        <FavoriteButton masterId="m1" />
      </div>
    )
    await user.click(screen.getByTestId('favorite-btn-m1'))
    expect(parentClick).not.toHaveBeenCalled()
  })
})
