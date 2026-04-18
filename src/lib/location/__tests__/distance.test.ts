import { describe, it, expect } from 'vitest'
import { haversineMeters, formatDistance } from '../distance'

describe('haversineMeters', () => {
  it('returns 0 for identical points', () => {
    const p = { lat: 55.7558, lng: 37.6173 }
    expect(haversineMeters(p, p)).toBeCloseTo(0, 1)
  })

  it('computes Moscow Kremlin → Bolshoi Theatre (~600m)', () => {
    const kremlin = { lat: 55.7520, lng: 37.6175 }
    const bolshoi = { lat: 55.7601, lng: 37.6186 }
    const d = haversineMeters(kremlin, bolshoi)
    expect(d).toBeGreaterThan(800)
    expect(d).toBeLessThan(1000)
  })

  it('is symmetric', () => {
    const a = { lat: 55.75, lng: 37.62 }
    const b = { lat: 56.83, lng: 60.60 }
    expect(haversineMeters(a, b)).toBeCloseTo(haversineMeters(b, a), 1)
  })
})

describe('formatDistance', () => {
  it('formats < 1 km with rounded meters', () => {
    expect(formatDistance(123)).toBe('120 м')
    expect(formatDistance(455)).toBe('460 м')
    expect(formatDistance(5)).toBe('10 м')
  })

  it('formats < 10 km with one decimal', () => {
    expect(formatDistance(1500)).toBe('1,5 км')
    expect(formatDistance(3210)).toBe('3,2 км')
  })

  it('formats ≥ 10 km with no decimals', () => {
    expect(formatDistance(12300)).toBe('12 км')
    expect(formatDistance(100500)).toBe('101 км')
  })

  it('returns empty string for invalid input', () => {
    expect(formatDistance(NaN)).toBe('')
    expect(formatDistance(-1)).toBe('')
  })
})
