import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useUpdatePrompt } from '../useUpdatePrompt'

vi.mock('@/lib/sw-register', () => ({
  activateWaitingSW: vi.fn(),
}))

describe('useUpdatePrompt', () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('returns updateAvailable=false by default', () => {
    const { result } = renderHook(() => useUpdatePrompt())
    expect(result.current.updateAvailable).toBe(false)
  })

  it('sets updateAvailable on sw-update-available event', () => {
    const { result } = renderHook(() => useUpdatePrompt())

    act(() => {
      window.dispatchEvent(new CustomEvent('sw-update-available'))
    })

    expect(result.current.updateAvailable).toBe(true)
  })

  it('update() calls activateWaitingSW', async () => {
    const { activateWaitingSW } = await import('@/lib/sw-register')
    const { result } = renderHook(() => useUpdatePrompt())

    act(() => {
      window.dispatchEvent(new CustomEvent('sw-update-available'))
    })

    act(() => {
      result.current.update()
    })

    expect(activateWaitingSW).toHaveBeenCalled()
  })

  it('dismiss() hides banner and sets sessionStorage', () => {
    const { result } = renderHook(() => useUpdatePrompt())

    act(() => {
      window.dispatchEvent(new CustomEvent('sw-update-available'))
    })
    expect(result.current.updateAvailable).toBe(true)

    act(() => {
      result.current.dismiss()
    })
    expect(result.current.updateAvailable).toBe(false)
    expect(sessionStorage.getItem('qleex-update-dismissed')).toBe('1')
  })

  it('does not show when session-dismissed', () => {
    sessionStorage.setItem('qleex-update-dismissed', '1')
    const { result } = renderHook(() => useUpdatePrompt())

    act(() => {
      window.dispatchEvent(new CustomEvent('sw-update-available'))
    })

    expect(result.current.updateAvailable).toBe(false)
  })
})
