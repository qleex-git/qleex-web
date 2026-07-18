import { describe, it, expect } from 'vitest'
import { formatDistance } from '../format-distance'

describe('formatDistance (km input)', () => {
  it('returns null for null / undefined / negative / non-finite', () => {
    expect(formatDistance(null)).toBeNull()
    expect(formatDistance(undefined)).toBeNull()
    expect(formatDistance(-1)).toBeNull()
    expect(formatDistance(-0.5)).toBeNull()
    expect(formatDistance(NaN)).toBeNull()
    expect(formatDistance(Infinity)).toBeNull()
  })

  it('shows «менее 100 м» under 0.1 km (never «0 м»)', () => {
    expect(formatDistance(0)).toBe('менее 100 м')
    expect(formatDistance(0.05)).toBe('менее 100 м')
    expect(formatDistance(0.099)).toBe('менее 100 м')
  })

  it('rounds sub-kilometre distances to the nearest 50 m', () => {
    expect(formatDistance(0.1)).toBe('100 м')
    expect(formatDistance(0.3)).toBe('300 м')
    expect(formatDistance(0.32)).toBe('300 м')
    expect(formatDistance(0.85)).toBe('850 м')
    expect(formatDistance(0.95)).toBe('950 м')
  })

  it('promotes a value that rounds to 1000 m into «1 км»', () => {
    expect(formatDistance(0.99)).toBe('1 км')
  })

  it('formats ≥ 1 km with a trimmed one-decimal, comma-separated value', () => {
    expect(formatDistance(1)).toBe('1 км')
    expect(formatDistance(1.0)).toBe('1 км')
    expect(formatDistance(1.24)).toBe('1,2 км')
    expect(formatDistance(1.25)).toBe('1,3 км')
    expect(formatDistance(2.3)).toBe('2,3 км')
    expect(formatDistance(9.9)).toBe('9,9 км')
  })

  it('rounds to an integer at or above 100 km', () => {
    expect(formatDistance(100)).toBe('100 км')
    expect(formatDistance(100.4)).toBe('100 км')
    expect(formatDistance(128.7)).toBe('129 км')
  })
})
