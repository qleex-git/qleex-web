import { describe, it, expect } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useStepFlow } from '../useStepFlow'

const STEPS = ['identifier', 'otp', 'name'] as const

describe('useStepFlow', () => {
  it('starts at first step by default', () => {
    const { result } = renderHook(() => useStepFlow({ steps: STEPS }))
    expect(result.current.currentStep).toBe('identifier')
    expect(result.current.currentIndex).toBe(0)
    expect(result.current.isFirst).toBe(true)
    expect(result.current.isLast).toBe(false)
  })

  it('starts at provided initialStep', () => {
    const { result } = renderHook(() => useStepFlow({ steps: STEPS, initialStep: 'otp' }))
    expect(result.current.currentStep).toBe('otp')
    expect(result.current.currentIndex).toBe(1)
    expect(result.current.isFirst).toBe(false)
    expect(result.current.isLast).toBe(false)
  })

  it('next advances forward', () => {
    const { result } = renderHook(() => useStepFlow({ steps: STEPS }))
    act(() => result.current.next())
    expect(result.current.currentStep).toBe('otp')
    act(() => result.current.next())
    expect(result.current.currentStep).toBe('name')
    expect(result.current.isLast).toBe(true)
  })

  it('next does not advance past last step', () => {
    const { result } = renderHook(() => useStepFlow({ steps: STEPS, initialStep: 'name' }))
    act(() => result.current.next())
    expect(result.current.currentStep).toBe('name')
    expect(result.current.isLast).toBe(true)
  })

  it('back goes to previous step', () => {
    const { result } = renderHook(() => useStepFlow({ steps: STEPS, initialStep: 'name' }))
    act(() => result.current.back())
    expect(result.current.currentStep).toBe('otp')
    act(() => result.current.back())
    expect(result.current.currentStep).toBe('identifier')
  })

  it('back does not go past first step', () => {
    const { result } = renderHook(() => useStepFlow({ steps: STEPS }))
    act(() => result.current.back())
    expect(result.current.currentStep).toBe('identifier')
    expect(result.current.isFirst).toBe(true)
  })

  it('goTo jumps to arbitrary step', () => {
    const { result } = renderHook(() => useStepFlow({ steps: STEPS }))
    act(() => result.current.goTo('name'))
    expect(result.current.currentStep).toBe('name')
    expect(result.current.currentIndex).toBe(2)
  })

  it('reset returns to first step', () => {
    const { result } = renderHook(() => useStepFlow({ steps: STEPS, initialStep: 'name' }))
    act(() => result.current.reset())
    expect(result.current.currentStep).toBe('identifier')
    expect(result.current.isFirst).toBe(true)
  })
})
