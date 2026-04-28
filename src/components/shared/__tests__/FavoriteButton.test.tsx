import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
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

vi.mock('@/hooks/useFavorites', () => ({
  useFavoriteIds: () => ({ data: mockFavoriteIds }),
  useToggleFavorite: () => ({ mutate: mockMutate }),
}))

import { FavoriteButton } from '../FavoriteButton'

beforeEach(() => {
  mockPush.mockClear()
  mockMutate.mockClear()
  mockFavoriteIds = new Set()
  mockIsAuthenticated = true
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

  it('does not toggle when not authenticated (opens auth instead)', async () => {
    mockIsAuthenticated = false
    const user = userEvent.setup()
    render(<FavoriteButton masterId="m1" />)
    await user.click(screen.getByTestId('favorite-btn-m1'))
    expect(mockMutate).not.toHaveBeenCalled()
    // Auth is handled via openAuth() or router.push — either way, mutate should not fire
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
