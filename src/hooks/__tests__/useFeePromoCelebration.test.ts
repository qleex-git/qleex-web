import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useFeePromoCelebration } from '../useFeePromoCelebration'

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
})

describe('useFeePromoCelebration', () => {
  const future = () => new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString()
  const past = () => new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString()

  it('visible=true with future deadline and clean storage', () => {
    const { result } = renderHook(() => useFeePromoCelebration('u-1', future()))
    expect(result.current.visible).toBe(true)
  })

  it('visible=false when already celebrated for this user', () => {
    localStorage.setItem('fee-promo-celebration:v1:u-1', '1')
    const { result } = renderHook(() => useFeePromoCelebration('u-1', future()))
    expect(result.current.visible).toBe(false)
  })

  it('visible=false when promo deadline is in the past', () => {
    const { result } = renderHook(() => useFeePromoCelebration('u-1', past()))
    expect(result.current.visible).toBe(false)
  })

  it('visible=false when no deadline (Founding lifetime master)', () => {
    const { result } = renderHook(() => useFeePromoCelebration('u-1', null))
    expect(result.current.visible).toBe(false)
  })

  it('dismiss flips visible to false and persists for next mount', () => {
    const { result, rerender } = renderHook(() => useFeePromoCelebration('u-1', future()))
    expect(result.current.visible).toBe(true)

    // First mount marked it as seen via the localStorage side-effect.
    expect(localStorage.getItem('fee-promo-celebration:v1:u-1')).toBe('1')

    act(() => result.current.dismiss())
    expect(result.current.visible).toBe(false)

    // Even on rerender (or remount after navigation) it stays hidden.
    rerender()
    expect(result.current.visible).toBe(false)
  })
})
