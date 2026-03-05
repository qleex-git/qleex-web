import { describe, it, expect, vi, beforeEach } from 'vitest'
import { hapticTap, hapticSuccess, hapticError, hapticSelection } from '../haptics'

// The SDK mock from setup.tsx has isAvailable: () => false by default
// so all TMA haptics fall through to navigator.vibrate

describe('haptics', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('hapticTap calls vibrate with 10 when TMA unavailable', () => {
    const vibrate = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, writable: true, configurable: true })
    hapticTap()
    expect(vibrate).toHaveBeenCalledWith(10)
  })

  it('hapticSuccess calls vibrate with pattern when TMA unavailable', () => {
    const vibrate = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, writable: true, configurable: true })
    hapticSuccess()
    expect(vibrate).toHaveBeenCalledWith([10, 30, 10])
  })

  it('does not throw when vibrate is unavailable', () => {
    Object.defineProperty(navigator, 'vibrate', { value: undefined, writable: true, configurable: true })
    expect(() => hapticTap()).not.toThrow()
    expect(() => hapticSuccess()).not.toThrow()
  })

  it('hapticError calls vibrate with error pattern when TMA unavailable', () => {
    const vibrate = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, writable: true, configurable: true })
    hapticError()
    expect(vibrate).toHaveBeenCalledWith([30, 50, 30])
  })

  it('hapticSelection does not throw', () => {
    expect(() => hapticSelection()).not.toThrow()
  })

  it('hapticTap uses TMA API when available', async () => {
    const { hapticFeedback } = await import('@telegram-apps/sdk')
    const origIsAvailable = hapticFeedback.impactOccurred.isAvailable
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(hapticFeedback.impactOccurred as any).isAvailable = () => true
    const vibrate = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, writable: true, configurable: true })

    hapticTap()

    expect(hapticFeedback.impactOccurred).toHaveBeenCalledWith('medium')
    expect(vibrate).not.toHaveBeenCalled()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(hapticFeedback.impactOccurred as any).isAvailable = origIsAvailable
  })
})
