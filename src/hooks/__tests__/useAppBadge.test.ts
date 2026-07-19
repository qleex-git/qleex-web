import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useAppBadge } from '../useAppBadge'

/* eslint-disable @typescript-eslint/no-explicit-any */
describe('useAppBadge', () => {
  let setAppBadge: ReturnType<typeof vi.fn>
  let clearAppBadge: ReturnType<typeof vi.fn>

  beforeEach(() => {
    setAppBadge = vi.fn(() => Promise.resolve())
    clearAppBadge = vi.fn(() => Promise.resolve())
    ;(navigator as any).setAppBadge = setAppBadge
    ;(navigator as any).clearAppBadge = clearAppBadge
  })

  afterEach(() => {
    delete (navigator as any).setAppBadge
    delete (navigator as any).clearAppBadge
  })

  it('sets the badge to the unread count', () => {
    renderHook(() => useAppBadge(5))
    expect(setAppBadge).toHaveBeenCalledWith(5)
    expect(clearAppBadge).not.toHaveBeenCalled()
  })

  it('clears the badge at zero', () => {
    renderHook(() => useAppBadge(0))
    expect(clearAppBadge).toHaveBeenCalledTimes(1)
    expect(setAppBadge).not.toHaveBeenCalled()
  })

  it('treats undefined as clear', () => {
    renderHook(() => useAppBadge(undefined))
    expect(clearAppBadge).toHaveBeenCalledTimes(1)
  })

  it('updates when the count changes', () => {
    const { rerender } = renderHook(({ c }: { c: number }) => useAppBadge(c), {
      initialProps: { c: 3 },
    })
    expect(setAppBadge).toHaveBeenLastCalledWith(3)
    rerender({ c: 7 })
    expect(setAppBadge).toHaveBeenLastCalledWith(7)
    rerender({ c: 0 })
    expect(clearAppBadge).toHaveBeenCalled()
  })

  it('floors and clamps non-integer / negative counts', () => {
    renderHook(() => useAppBadge(2.9))
    expect(setAppBadge).toHaveBeenCalledWith(2)
  })

  it('no-ops (no throw) when the Badging API is unsupported', () => {
    delete (navigator as any).setAppBadge
    delete (navigator as any).clearAppBadge
    expect(() => renderHook(() => useAppBadge(4))).not.toThrow()
  })
})
