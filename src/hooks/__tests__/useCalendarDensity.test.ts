import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useCalendarDensity } from '../useCalendarDensity'

const STORAGE_KEY = 'qleex.calendar.density'

describe('useCalendarDensity', () => {
  beforeEach(() => window.localStorage.clear())

  it('defaults to normal (60 px/hr)', () => {
    const { result } = renderHook(() => useCalendarDensity())
    expect(result.current.density).toBe('normal')
    expect(result.current.hourHeight).toBe(60)
  })

  it('hydrates a persisted compact preference after mount', async () => {
    window.localStorage.setItem(STORAGE_KEY, 'compact')
    const { result } = renderHook(() => useCalendarDensity())
    await waitFor(() => expect(result.current.density).toBe('compact'))
    expect(result.current.hourHeight).toBe(40)
  })

  it('persists on setDensity', () => {
    const { result } = renderHook(() => useCalendarDensity())
    act(() => result.current.setDensity('comfortable'))
    expect(result.current.hourHeight).toBe(84)
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('comfortable')
  })

  it('step clamps at the ends', () => {
    const { result } = renderHook(() => useCalendarDensity())
    act(() => result.current.step(-1)) // normal → compact
    expect(result.current.density).toBe('compact')
    act(() => result.current.step(-1)) // clamp at compact
    expect(result.current.density).toBe('compact')
    act(() => result.current.step(1))  // compact → normal
    act(() => result.current.step(1))  // normal → comfortable
    act(() => result.current.step(1))  // clamp at comfortable
    expect(result.current.density).toBe('comfortable')
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('comfortable')
  })
})
