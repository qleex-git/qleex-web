import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useOnboardingCelebration } from '../useOnboardingCelebration'

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
})

describe('useOnboardingCelebration', () => {
  it('returns visible=true when completeness=100 and not celebrated', () => {
    const { result } = renderHook(() => useOnboardingCelebration('user-1', 100))
    expect(result.current.visible).toBe(true)
  })

  it('returns visible=false when already celebrated (localStorage)', () => {
    localStorage.setItem('onboarding:profile-complete:v1:user-1', '1')
    const { result } = renderHook(() => useOnboardingCelebration('user-1', 100))
    expect(result.current.visible).toBe(false)
  })

  it('dismiss sets visible=false', () => {
    const { result } = renderHook(() => useOnboardingCelebration('user-1', 100))
    expect(result.current.visible).toBe(true)

    act(() => {
      result.current.dismiss()
    })

    expect(result.current.visible).toBe(false)
  })
})
