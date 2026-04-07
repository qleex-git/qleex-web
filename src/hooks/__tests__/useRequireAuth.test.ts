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
    useAuthStore.setState({ accessToken: null, refreshToken: null, user: null, hydrated: true })
    useAuthSheetStore.setState({ open: false })
  })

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

  it('returns false when not authenticated, true when authenticated', () => {
    const { result, rerender } = renderHook(() => useRequireAuth())
    expect(result.current).toBe(false)

    useAuthStore.setState({ accessToken: 'valid-token' })
    rerender()
    expect(result.current).toBe(true)
  })
})
