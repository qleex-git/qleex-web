import { describe, it, expect } from 'vitest'
import { cardEnter, statusHighlight, stepEnter, pressable, shimmer, stagger, sheetEnter } from '../motion'

describe('motion presets', () => {
  describe('cardEnter', () => {
    it('returns motion-fade-up when motionOK is true', () => {
      const result = cardEnter({ motionOK: true })
      expect(result.className).toContain('motion-fade-up')
    })

    it('returns empty class for above-fold index (0)', () => {
      expect(cardEnter({ index: 0, motionOK: true }).className).toBe('')
    })

    it('returns empty class for above-fold index (2)', () => {
      expect(cardEnter({ index: 2, motionOK: true }).className).toBe('')
    })

    it('returns delay for index 5 (5-3)*50 = 100ms', () => {
      const result = cardEnter({ index: 5, motionOK: true })
      expect(result.className).toContain('motion-fade-up')
      expect(result.style).toEqual({ animationDelay: '100ms' })
    })

    it('caps delay at 500ms for large index', () => {
      expect(cardEnter({ index: 30, motionOK: true }).style).toEqual({ animationDelay: '500ms' })
    })

    it('returns empty class when motionOK is false', () => {
      const result = cardEnter({ motionOK: false })
      expect(result.className).toBe('')
      expect(result.style).toBeUndefined()
    })

    it('returns empty class when seen is true', () => {
      expect(cardEnter({ seen: true, motionOK: true }).className).toBe('')
    })

    it('returns no style when no delay needed (index 3)', () => {
      const result = cardEnter({ index: 3, motionOK: true })
      expect(result.className).toContain('motion-fade-up')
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
    it('returns motion-fade-in when motionOK is true', () => {
      expect(stepEnter(true).className).toBe('motion-fade-in')
    })

    it('returns empty when motionOK is false', () => {
      expect(stepEnter(false).className).toBe('')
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

  describe('shimmer', () => {
    it('returns motion-shimmer by default', () => {
      expect(shimmer()).toBe('motion-shimmer')
    })

    it('returns empty when motionOK is false', () => {
      expect(shimmer(false)).toBe('')
    })
  })

  describe('stagger', () => {
    it('returns empty for index 0', () => {
      expect(stagger(0)).toBe('')
    })

    it('returns delay class for positive index', () => {
      expect(stagger(3)).toBe('motion-delay-3')
    })

    it('clamps to 8', () => {
      expect(stagger(15)).toBe('motion-delay-8')
    })

    it('clamps negative to 0', () => {
      expect(stagger(-5)).toBe('')
    })
  })

  describe('sheetEnter', () => {
    it('returns motion-sheet-up by default', () => {
      expect(sheetEnter()).toBe('motion-sheet-up')
    })

    it('returns empty when motionOK is false', () => {
      expect(sheetEnter(false)).toBe('')
    })
  })
})
