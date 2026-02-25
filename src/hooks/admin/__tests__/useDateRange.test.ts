import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useDateRange } from '../useDateRange'

describe('useDateRange', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2024-06-15T12:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('defaults to 30d preset', () => {
    const { result } = renderHook(() => useDateRange())
    expect(result.current.preset).toBe('30d')
    expect(result.current.to).toBe('2024-06-15')
    expect(result.current.from).toBe('2024-05-16')
  })

  it('supports 7d preset', () => {
    const { result } = renderHook(() => useDateRange('7d'))
    expect(result.current.preset).toBe('7d')
    expect(result.current.from).toBe('2024-06-08')
    expect(result.current.to).toBe('2024-06-15')
  })

  it('supports 90d preset', () => {
    const { result } = renderHook(() => useDateRange('90d'))
    expect(result.current.from).toBe('2024-03-17')
    expect(result.current.to).toBe('2024-06-15')
  })

  it('setPreset changes range', () => {
    const { result } = renderHook(() => useDateRange())
    act(() => result.current.setPreset('7d'))
    expect(result.current.preset).toBe('7d')
    expect(result.current.from).toBe('2024-06-08')
  })

  it('custom preset uses customFrom/customTo', () => {
    const { result } = renderHook(() => useDateRange())
    act(() => {
      result.current.setCustomFrom('2024-01-01')
      result.current.setCustomTo('2024-01-31')
      result.current.setPreset('custom')
    })
    expect(result.current.from).toBe('2024-01-01')
    expect(result.current.to).toBe('2024-01-31')
  })
})
