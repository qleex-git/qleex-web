import { describe, it, expect, vi, beforeEach } from 'vitest'
import { hapticTap, hapticSuccess } from '../haptics'

describe('haptics', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('hapticTap calls vibrate with 10', () => {
    const vibrate = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, writable: true, configurable: true })
    hapticTap()
    expect(vibrate).toHaveBeenCalledWith(10)
  })

  it('hapticSuccess calls vibrate with pattern', () => {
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
})
