import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'

const h = vi.hoisted(() => ({
  openAuth: vi.fn(),
  authSheetOpen: { value: false },
  isAuthenticated: { value: false },
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: (sel: (s: { isAuthenticated: boolean }) => unknown) =>
    sel({ isAuthenticated: h.isAuthenticated.value }),
}))

vi.mock('@/stores/auth-sheet', () => ({
  useAuthSheetStore: (sel: (s: { open: boolean; openAuth: typeof h.openAuth }) => unknown) =>
    sel({ open: h.authSheetOpen.value, openAuth: h.openAuth }),
}))

import { useWaitlistLateAuth } from '../useWaitlistLateAuth'

function lastOnComplete(): (() => void) | undefined {
  const calls = h.openAuth.mock.calls
  return calls[calls.length - 1]?.[0]?.onComplete as (() => void) | undefined
}

describe('useWaitlistLateAuth', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    h.authSheetOpen.value = false
    h.isAuthenticated.value = false
  })

  it('runs the action immediately for an authenticated visitor and never opens auth', () => {
    h.isAuthenticated.value = true
    const action = vi.fn()
    const { result } = renderHook(() => useWaitlistLateAuth())

    act(() => { result.current.withAuth(action) })

    expect(action).toHaveBeenCalledTimes(1)
    expect(h.openAuth).not.toHaveBeenCalled()
  })

  it('defers an anonymous action behind openAuth instead of blocking it', () => {
    const action = vi.fn()
    const { result } = renderHook(() => useWaitlistLateAuth())

    act(() => { result.current.withAuth(action) })

    expect(action).not.toHaveBeenCalled()
    expect(h.openAuth).toHaveBeenCalledTimes(1)
    expect(h.openAuth.mock.calls[0]?.[0]?.registrationContext).toBe('CLIENT')
  })

  it('completes the deferred action once auth succeeds', () => {
    const action = vi.fn()
    const { result } = renderHook(() => useWaitlistLateAuth())

    act(() => { result.current.withAuth(action) })
    act(() => { lastOnComplete()?.() })

    expect(action).toHaveBeenCalledTimes(1)
  })

  it('ignores a resurrected onComplete from a dismissed auth sheet (generation guard)', () => {
    const action = vi.fn()
    const { result, rerender } = renderHook(() => useWaitlistLateAuth())

    act(() => { result.current.withAuth(action) })
    const stale = lastOnComplete()

    // Visitor opens then dismisses the auth sheet without completing.
    act(() => { h.authSheetOpen.value = true; rerender() })
    act(() => { h.authSheetOpen.value = false; rerender() })

    // A late-resolving OTP verify fires the frozen closure.
    act(() => { stale?.() })

    expect(action).not.toHaveBeenCalled()
  })

  it('still works on a fresh attempt after a dismissed one', () => {
    const first = vi.fn()
    const second = vi.fn()
    const { result, rerender } = renderHook(() => useWaitlistLateAuth())

    act(() => { result.current.withAuth(first) })
    act(() => { h.authSheetOpen.value = true; rerender() })
    act(() => { h.authSheetOpen.value = false; rerender() })

    act(() => { result.current.withAuth(second) })
    act(() => { lastOnComplete()?.() })

    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })
})
