import { describe, it, expect } from 'vitest'
import { detectGestureDirection, isScrollableInAxis } from '../gesture'

describe('detectGestureDirection', () => {
  it('returns undecided within deadzone', () => {
    expect(detectGestureDirection(5, 3)).toBe('undecided')
    expect(detectGestureDirection(0, 0)).toBe('undecided')
    expect(detectGestureDirection(9, 9)).toBe('undecided')
  })

  it('returns vertical when |deltaY| > |deltaX| past deadzone', () => {
    expect(detectGestureDirection(3, 15)).toBe('vertical')
    expect(detectGestureDirection(-2, -20)).toBe('vertical')
  })

  it('returns horizontal when |deltaX| > |deltaY| past deadzone', () => {
    expect(detectGestureDirection(15, 3)).toBe('horizontal')
    expect(detectGestureDirection(-20, 2)).toBe('horizontal')
  })

  it('respects custom deadzone value', () => {
    expect(detectGestureDirection(15, 3, 20)).toBe('undecided')
    expect(detectGestureDirection(25, 3, 20)).toBe('horizontal')
  })
})

describe('isScrollableInAxis', () => {
  it('detects overflow-x: auto with overflowing content', () => {
    const el = document.createElement('div')
    Object.defineProperty(el, 'scrollWidth', { value: 500 })
    Object.defineProperty(el, 'clientWidth', { value: 300 })
    el.style.overflowX = 'auto'
    document.body.appendChild(el)

    expect(isScrollableInAxis(el, 'x')).toBe(true)

    document.body.removeChild(el)
  })

  it('returns false for overflow-x: hidden', () => {
    const el = document.createElement('div')
    Object.defineProperty(el, 'scrollWidth', { value: 500 })
    Object.defineProperty(el, 'clientWidth', { value: 300 })
    el.style.overflowX = 'hidden'
    document.body.appendChild(el)

    expect(isScrollableInAxis(el, 'x')).toBe(false)

    document.body.removeChild(el)
  })

  it('returns false when content does not overflow', () => {
    const el = document.createElement('div')
    Object.defineProperty(el, 'scrollWidth', { value: 300 })
    Object.defineProperty(el, 'clientWidth', { value: 300 })
    el.style.overflowX = 'auto'
    document.body.appendChild(el)

    expect(isScrollableInAxis(el, 'x')).toBe(false)

    document.body.removeChild(el)
  })
})
