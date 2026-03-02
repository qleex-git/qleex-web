import { describe, it, expect } from 'vitest'
import { cardEnter, statusHighlight, stepEnter, pressable } from '../motion'

describe('motion presets', () => {
  describe('cardEnter', () => {
    it('returns animate-in when motionOK is true', () => {
      const result = cardEnter({ motionOK: true })
      expect(result.className).toContain('animate-in')
    })

    it('returns empty class for above-fold index (0)', () => {
      const result = cardEnter({ index: 0, motionOK: true })
      expect(result.className).toBe('')
    })

    it('returns empty class for above-fold index (2)', () => {
      const result = cardEnter({ index: 2, motionOK: true })
      expect(result.className).toBe('')
    })

    it('returns delay for index 5 (5-3)*50 = 100ms', () => {
      const result = cardEnter({ index: 5, motionOK: true })
      expect(result.className).toContain('animate-in')
      expect(result.style).toEqual({ animationDelay: '100ms' })
    })

    it('caps delay at 500ms for large index', () => {
      const result = cardEnter({ index: 30, motionOK: true })
      expect(result.style).toEqual({ animationDelay: '500ms' })
    })

    it('returns empty class when motionOK is false', () => {
      const result = cardEnter({ motionOK: false })
      expect(result.className).toBe('')
      expect(result.style).toBeUndefined()
    })

    it('returns empty class when seen is true', () => {
      const result = cardEnter({ seen: true, motionOK: true })
      expect(result.className).toBe('')
    })

    it('returns no style when no delay needed (index 3)', () => {
      const result = cardEnter({ index: 3, motionOK: true })
      expect(result.className).toContain('animate-in')
      expect(result.style).toBeUndefined()
    })
  })

  describe('statusHighlight', () => {
    it('returns highlight class when motionOK is true', () => {
      expect(statusHighlight(true)).toBe('animate-highlight-ring')
    })

    it('returns empty string when motionOK is false', () => {
      expect(statusHighlight(false)).toBe('')
    })
  })

  describe('stepEnter', () => {
    it('returns fade-in when motionOK is true', () => {
      const result = stepEnter(true)
      expect(result.className).toContain('animate-in')
      expect(result.className).toContain('fade-in')
    })

    it('returns empty when motionOK is false', () => {
      const result = stepEnter(false)
      expect(result.className).toBe('')
    })
  })

  describe('pressable', () => {
    it('returns opacity-50 when disabled', () => {
      expect(pressable({ disabled: true })).toContain('opacity-50')
      expect(pressable({ disabled: true })).toContain('cursor-not-allowed')
    })

    it('returns no transition when motionOK is false', () => {
      const result = pressable({ motionOK: false })
      expect(result).not.toContain('transition')
      expect(result).toContain('scale-[0.98]')
    })

    it('returns transition-all with scale when motionOK is true', () => {
      const result = pressable({ motionOK: true })
      expect(result).toContain('transition-all')
      expect(result).toContain('scale-[0.98]')
    })
  })
})
