import { describe, it, expect } from 'vitest'
import {
  CATEGORY_OPTIONS,
  PRICE_PRESETS,
  RATING_OPTIONS,
  formatPriceRange,
  getCategoryLabel,
} from '../filters'

describe('filters', () => {
  it('CATEGORY_OPTIONS has 8 categories', () => {
    expect(CATEGORY_OPTIONS).toHaveLength(8)
  })

  it('PRICE_PRESETS has 4 presets', () => {
    expect(PRICE_PRESETS).toHaveLength(4)
  })

  it('RATING_OPTIONS has 3 options', () => {
    // Wave 11a — `noUncheckedIndexedAccess`: array access returns T |
    // undefined. `toHaveLength(3)` above pins the length, so the three
    // index lookups are safe to `!`-assert.
    expect(RATING_OPTIONS).toHaveLength(3)
    expect(RATING_OPTIONS[0]!.value).toBeUndefined()
    expect(RATING_OPTIONS[1]!.value).toBe(4.0)
    expect(RATING_OPTIONS[2]!.value).toBe(4.5)
  })

  it('formatPriceRange with min and max', () => {
    expect(formatPriceRange(1000, 3000)).toContain('1')
    expect(formatPriceRange(1000, 3000)).toContain('3')
    expect(formatPriceRange(1000, 3000)).toContain('₽')
  })

  it('formatPriceRange with only min', () => {
    expect(formatPriceRange(5000, undefined)).toContain('От')
    expect(formatPriceRange(5000, undefined)).toContain('₽')
  })

  it('formatPriceRange with only max', () => {
    expect(formatPriceRange(undefined, 1000)).toContain('До')
    expect(formatPriceRange(undefined, 1000)).toContain('₽')
  })

  it('formatPriceRange with no values returns Цена', () => {
    expect(formatPriceRange()).toBe('Цена')
  })

  it('getCategoryLabel returns label for known category', () => {
    expect(getCategoryLabel('HAIR')).toBe('Волосы')
    expect(getCategoryLabel('NAILS')).toBe('Ногти')
  })

  it('getCategoryLabel returns value for unknown category', () => {
    expect(getCategoryLabel('UNKNOWN' as never)).toBe('UNKNOWN')
  })
})
