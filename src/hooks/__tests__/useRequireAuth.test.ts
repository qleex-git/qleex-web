import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useAuthStore } from '@/stores/auth'
import { useAuthSheetStore } from '@/stores/auth-sheet'

const mockReplace = vi.fn()
let mockPathname = '/bookings'
let mockSearchParams = new URLSearchParams()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: mockReplace, back: vi.fn() }),
  usePathname: () => mockPathname,
  useSearchParams: () => mockSearchParams,
}))

import { useRequireAuth } from '../useRequireAuth'

describe('useRequireAuth', () => {
  beforeEach(() => {
    mockReplace.mockClear()
    mockPathname = '/bookings'
    mockSearchParams = new URLSearchParams()
    useAuthStore.setState({ accessToken: null, user: null, hydrated: true, refreshing: false })
    useAuthSheetStore.setState({ open: false })
  })

  const fakeUser = { id: 'u1' } as unknown as NonNullable<
    ReturnType<typeof useAuthStore.getState>['user']
  >

  it('does not redirect before hydration', () => {
    useAuthStore.setState({ hydrated: false })
    renderHook(() => useRequireAuth())
    expect(useAuthSheetStore.getState().open).toBe(false)
  })

  it('returns false before hydration even with token', () => {
    useAuthStore.setState({ accessToken: 'valid-token', hydrated: false })
    const { result } = renderHook(() => useRequireAuth())
    expect(result.current).toBe(false)
  })

  it('opens auth sheet when not authenticated', () => {
    renderHook(() => useRequireAuth())
    expect(useAuthSheetStore.getState().open).toBe(true)
  })

  it('does not open auth when authenticated', () => {
    useAuthStore.setState({ accessToken: 'valid-token' })
    renderHook(() => useRequireAuth())
    expect(useAuthSheetStore.getState().open).toBe(false)
  })

  it('opens auth sheet when pathname is /masters/123', () => {
    mockPathname = '/masters/123'
    renderHook(() => useRequireAuth())
    expect(useAuthSheetStore.getState().open).toBe(true)
  })

  it('opens auth sheet when query params present', () => {
    mockPathname = '/masters'
    mockSearchParams = new URLSearchParams('tab=reviews')
    renderHook(() => useRequireAuth())
    expect(useAuthSheetStore.getState().open).toBe(true)
  })

  // --- Reload race: silent refresh (RT cookie → AT) is async on page load ---

  it('does not open auth while a silent refresh is in flight (persisted user, no AT)', () => {
    useAuthStore.setState({ user: fakeUser, accessToken: null, refreshing: true })
    renderHook(() => useRequireAuth())
    expect(useAuthSheetStore.getState().open).toBe(false)
    expect(mockReplace).not.toHaveBeenCalled()
  })

  it('does not open auth when a persisted user exists but AT not yet restored', () => {
    // Pre-start window: refresh hasn't flipped `refreshing` true yet, but the
    // persisted user means a silent refresh will run — must wait, not prompt.
    useAuthStore.setState({ user: fakeUser, accessToken: null, refreshing: false })
    renderHook(() => useRequireAuth())
    expect(useAuthSheetStore.getState().open).toBe(false)
    expect(mockReplace).not.toHaveBeenCalled()
  })

  it('opens auth after a failed refresh clears the user (no AT, not refreshing, no user)', () => {
    // Mirrors the state Providers leaves after refreshSession() → null →
    // logout(): user null, refreshing false. The guard must then prompt.
    useAuthStore.setState({ user: null, accessToken: null, refreshing: false })
    renderHook(() => useRequireAuth())
    expect(useAuthSheetStore.getState().open).toBe(true)
  })

  it('does not prompt while refreshing then auths once the AT arrives', () => {
    useAuthStore.setState({ user: fakeUser, accessToken: null, refreshing: true })
    const { result, rerender } = renderHook(() => useRequireAuth())
    expect(result.current).toBe(false)
    expect(useAuthSheetStore.getState().open).toBe(false)

    // Refresh resolves: AT set, refreshing cleared.
    useAuthStore.setState({ accessToken: 'fresh-at', refreshing: false })
    rerender()
    expect(result.current).toBe(true)
    expect(useAuthSheetStore.getState().open).toBe(false)
  })

  it('returns false when not authenticated, true when authenticated', () => {
    const { result, rerender } = renderHook(() => useRequireAuth())
    expect(result.current).toBe(false)

    useAuthStore.setState({ accessToken: 'valid-token' })
    rerender()
    expect(result.current).toBe(true)
  })
})
