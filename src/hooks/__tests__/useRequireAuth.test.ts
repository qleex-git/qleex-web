import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useAuthStore } from '@/stores/auth'

// Track router calls
const mockReplace = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: mockReplace, back: vi.fn() }),
  usePathname: () => '/bookings',
  useSearchParams: () => new URLSearchParams(),
}))

import { useRequireAuth } from '../useRequireAuth'

describe('useRequireAuth', () => {
  beforeEach(() => {
    mockReplace.mockClear()
    useAuthStore.setState({ accessToken: null, refreshToken: null, user: null })
  })

  it('redirects to /auth when not authenticated', () => {
    renderHook(() => useRequireAuth())
    expect(mockReplace).toHaveBeenCalledWith('/auth?from=%2Fbookings')
  })

  it('returns false when not authenticated', () => {
    const { result } = renderHook(() => useRequireAuth())
    expect(result.current).toBe(false)
  })

  it('returns true and does not redirect when authenticated', () => {
    useAuthStore.setState({ accessToken: 'valid-token' })
    const { result } = renderHook(() => useRequireAuth())
    expect(result.current).toBe(true)
    expect(mockReplace).not.toHaveBeenCalled()
  })
})
