import { describe, it, expect, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useOtpInput } from '../useOtpInput'

function typeCode(result: ReturnType<typeof renderHook<ReturnType<typeof useOtpInput>, unknown>>['result'], code: string) {
  // Each digit in its own act() so the hook re-renders with updated `values`
  // between keystrokes (onChange closes over `values`).
  for (let i = 0; i < code.length; i++) {
    act(() => result.current.onChange(i, code[i]!))
  }
}

describe('useOtpInput', () => {
  it('fires onComplete once when the 6th digit lands', () => {
    const onComplete = vi.fn()
    const { result } = renderHook(() => useOtpInput(onComplete))
    typeCode(result, '123456')
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onComplete).toHaveBeenCalledWith('123456')
  })

  it('does NOT re-fire for the same code (clear + retype last digit)', () => {
    const onComplete = vi.fn()
    const { result } = renderHook(() => useOtpInput(onComplete))
    typeCode(result, '123456')
    // Clear the last digit then retype the same one.
    act(() => result.current.onChange(5, ''))
    act(() => result.current.onChange(5, '6'))
    expect(onComplete).toHaveBeenCalledTimes(1)
  })

  it('reset() allows the same code to fire again', () => {
    const onComplete = vi.fn()
    const { result } = renderHook(() => useOtpInput(onComplete))
    typeCode(result, '123456')
    act(() => result.current.reset())
    typeCode(result, '123456')
    expect(onComplete).toHaveBeenCalledTimes(2)
  })
})
