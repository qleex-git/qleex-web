import { describe, it, expect } from 'vitest'
import { circlePolygon, haversineKm } from '../geo-circle'

describe('geo-circle', () => {
  it('circlePolygon: closed ring of N+1 points, every vertex ~radiusKm from center', () => {
    const center = { lat: 55.75, lng: 37.62 }
    const poly = circlePolygon(center, 5, 32)
    const ring = poly.geometry.coordinates[0] ?? []
    expect(ring).toHaveLength(33)
    // ring is closed
    expect(ring[0]).toEqual(ring[ring.length - 1])
    // each vertex is ~5km from the centre (±2% for the approximation)
    for (const [lng, lat] of ring) {
      const d = haversineKm(center, { lat, lng })
      expect(d).toBeGreaterThan(4.9)
      expect(d).toBeLessThan(5.1)
    }
  })

  it('haversineKm: known distance (Moscow centre → ~10km north)', () => {
    const a = { lat: 55.75, lng: 37.62 }
    const b = { lat: 55.84, lng: 37.62 } // ~0.09° lat ≈ 10km
    expect(haversineKm(a, b)).toBeGreaterThan(9.5)
    expect(haversineKm(a, b)).toBeLessThan(10.5)
  })

  it('haversineKm: zero for identical points', () => {
    const a = { lat: 55.75, lng: 37.62 }
    expect(haversineKm(a, a)).toBe(0)
  })
})
