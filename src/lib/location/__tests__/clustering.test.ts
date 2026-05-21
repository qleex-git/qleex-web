import { describe, it, expect } from 'vitest'
import { createClusterer, bboxKey, bboxQueryParam } from '../clustering'
import type { BBox } from '../types'

const MSK: BBox = { minLat: 55.5, minLng: 37.4, maxLat: 55.9, maxLng: 37.8 }

function point(id: string, lat: number, lng: number) {
  return { id, lat, lng, payload: id }
}

describe('createClusterer', () => {
  it('returns INDIVIDUAL entries when points are far apart', () => {
    const c = createClusterer([
      point('A', 55.55, 37.45),
      point('B', 55.85, 37.75),
    ])
    const result = c.getClusters(MSK, 13)
    expect(result.length).toBe(2)
    expect(result.every((r) => r.kind === 'INDIVIDUAL')).toBe(true)
  })

  it('merges nearby points into a CLUSTER at low zoom', () => {
    const pts = [
      point('A', 55.7558, 37.6173),
      point('B', 55.7560, 37.6175),
      point('C', 55.7562, 37.6177),
    ]
    const c = createClusterer(pts)
    const result = c.getClusters(MSK, 10)
    // At zoom 10 cell is ~0.031° ≈ 3.4 km — three MSK-centre points merge.
    const cluster = result.find((r) => r.kind === 'CLUSTER')
    if (cluster?.kind !== 'CLUSTER') throw new Error('expected cluster')
    expect(cluster.count).toBe(3)
  })

  it('splits a cluster at high zoom', () => {
    const pts = [
      point('A', 55.7558, 37.6173),
      point('B', 55.7600, 37.6200), // ~500m away
    ]
    const c = createClusterer(pts)
    const low = c.getClusters(MSK, 10)
    const high = c.getClusters(MSK, 17)
    const lowClusters = low.filter((r) => r.kind === 'CLUSTER')
    const highClusters = high.filter((r) => r.kind === 'CLUSTER')
    expect(lowClusters.length).toBeGreaterThanOrEqual(1)
    expect(highClusters.length).toBe(0)
  })

  it('excludes points outside bbox', () => {
    const c = createClusterer([
      point('MSK', 55.7558, 37.6173),
      point('SPB', 59.9343, 30.3351),
    ])
    const result = c.getClusters(MSK, 12)
    expect(result.length).toBe(1)
    // Wave 11a — `result[0]` is `ClusterEntryOrPoint<string> | undefined`
    // under `noUncheckedIndexedAccess`; the length===1 assert proves
    // index 0 is defined. Narrow via discriminant before reading `.point`.
    const first = result[0]!
    expect(first.kind === 'INDIVIDUAL' && first.point.id).toBe('MSK')
  })

  it('cluster centroid averages member coords', () => {
    const pts = [
      point('A', 55.75, 37.60),
      point('B', 55.76, 37.62),
    ]
    const c = createClusterer(pts)
    const result = c.getClusters(MSK, 10)
    const cluster = result.find((r) => r.kind === 'CLUSTER')
    if (cluster?.kind === 'CLUSTER') {
      expect(cluster.center.lat).toBeCloseTo(55.755, 3)
      expect(cluster.center.lng).toBeCloseTo(37.61, 3)
    } else {
      throw new Error('expected cluster')
    }
  })

  it('minClusterSize=3 keeps pairs as individuals', () => {
    const pts = [
      point('A', 55.7558, 37.6173),
      point('B', 55.7560, 37.6175),
    ]
    const c = createClusterer(pts, { minClusterSize: 3 })
    const result = c.getClusters(MSK, 10)
    expect(result.every((r) => r.kind === 'INDIVIDUAL')).toBe(true)
  })

  it('expansionZoom is zoom + 2 capped at 20', () => {
    const pts = [
      point('A', 55.7558, 37.6173),
      point('B', 55.7560, 37.6175),
    ]
    const c = createClusterer(pts)
    const result = c.getClusters(MSK, 10)
    const cluster = result.find((r) => r.kind === 'CLUSTER')
    if (cluster?.kind !== 'CLUSTER') throw new Error('expected cluster')
    expect(cluster.expansionZoom).toBe(12)
  })
})

describe('bboxKey / bboxQueryParam', () => {
  it('rounds bboxKey to 3 decimals', () => {
    expect(bboxKey({ minLat: 55.12345, minLng: 37.6789, maxLat: 55.4, maxLng: 37.8 }))
      .toBe('55.123,37.679,55.4,37.8')
  })

  it('bboxQueryParam preserves precision for the server', () => {
    expect(bboxQueryParam({ minLat: 55.12345, minLng: 37.6789, maxLat: 55.4, maxLng: 37.8 }))
      .toBe('55.12345,37.6789,55.4,37.8')
  })
})
