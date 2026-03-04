import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useAuthStore } from '@/stores/auth'

// Track router calls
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
    useAuthStore.setState({ accessToken: null, refreshToken: null, user: null, hydrated: true })
  })

  it('does not redirect before hydration', () => {
    useAuthStore.setState({ hydrated: false })
    renderHook(() => useRequireAuth())
    expect(mockReplace).not.toHaveBeenCalled()
  })

  it('returns false before hydration even with token', () => {
    useAuthStore.setState({ accessToken: 'valid-token', hydrated: false })
    const { result } = renderHook(() => useRequireAuth())
    expect(result.current).toBe(false)
    expect(mockReplace).not.toHaveBeenCalled()
  })

  it('redirects to /auth?returnTo= when not authenticated', () => {
    renderHook(() => useRequireAuth())
    expect(mockReplace).toHaveBeenCalledWith('/auth?returnTo=%2Fbookings')
  })

  it('does not redirect when authenticated', () => {
    useAuthStore.setState({ accessToken: 'valid-token' })
    renderHook(() => useRequireAuth())
    expect(mockReplace).not.toHaveBeenCalled()
  })

  it('encodes pathname in returnTo', () => {
    mockPathname = '/masters/123'
    renderHook(() => useRequireAuth())
    expect(mockReplace).toHaveBeenCalledWith('/auth?returnTo=%2Fmasters%2F123')
  })

  it('preserves query params in returnTo', () => {
    mockPathname = '/masters'
    mockSearchParams = new URLSearchParams('tab=reviews')
    renderHook(() => useRequireAuth())
    expect(mockReplace).toHaveBeenCalledWith('/auth?returnTo=%2Fmasters%3Ftab%3Dreviews')
  })

  it('returns false when not authenticated, true when authenticated', () => {
    const { result, rerender } = renderHook(() => useRequireAuth())
    expect(result.current).toBe(false)

    useAuthStore.setState({ accessToken: 'valid-token' })
    rerender()
    expect(result.current).toBe(true)
  })
})
