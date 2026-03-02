import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useReducedMotion } from '../useReducedMotion'

describe('useReducedMotion', () => {
  let listeners: Array<() => void>
  let matchesValue: boolean

  beforeEach(() => {
    listeners = []
    matchesValue = false

    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation(() => ({
        get matches() { return matchesValue },
        addEventListener: (_: string, cb: () => void) => { listeners.push(cb) },
        removeEventListener: (_: string, cb: () => void) => {
          listeners = listeners.filter(l => l !== cb)
        },
      })),
    })
  })

  it('returns false when prefers-reduced-motion is not set', () => {
    const { result } = renderHook(() => useReducedMotion())
    expect(result.current).toBe(false)
  })

  it('returns true when prefers-reduced-motion is reduce', () => {
    matchesValue = true
    const { result } = renderHook(() => useReducedMotion())
    expect(result.current).toBe(true)
  })

  it('reacts to OS setting changes', () => {
    const { result } = renderHook(() => useReducedMotion())
    expect(result.current).toBe(false)

    act(() => {
      matchesValue = true
      listeners.forEach(l => l())
    })

    expect(result.current).toBe(true)
  })
})
