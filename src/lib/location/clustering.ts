import type { BBox, LatLng } from './types'

/**
 * Zero-dependency geo-cell clusterer.
 *
 * We don't need a full k-d tree — the public catalog caps a viewport
 * fetch at 500 points, and at that size bucketing into a zoom-aware
 * grid runs in < 1 ms. If we ever need more density (Moscow, full
 * country view, heatmaps), swap this for `supercluster` behind the same
 * interface — the facade is deliberately narrow.
 *
 * Algorithm per `getClusters(bbox, zoom)` call:
 *   1. Choose a grid cell size proportional to the current zoom level.
 *      At low zoom (zoomed out) the world is ~1°, at high zoom (zoomed
 *      in) we step down to ~0.001°.
 *   2. Drop every point that falls outside the bbox.
 *   3. Bucket surviving points by (latCell, lngCell).
 *   4. Cells with a single point become an INDIVIDUAL entry; cells with
 *      ≥ 2 points become a CLUSTER with a centroid.
 *
 * Callers render individuals and clusters differently (see CatalogMapView).
 */

export interface ClusterablePoint<T = unknown> {
  id: string
  lat: number
  lng: number
  payload: T
}

export interface IndividualEntry<T> {
  kind: 'INDIVIDUAL'
  point: ClusterablePoint<T>
}

export interface ClusterEntry<T> {
  kind: 'CLUSTER'
  /** Stable across `getClusters` calls at the same zoom for the same bucket. */
  id: string
  /** Centroid — average of all member coordinates. */
  center: LatLng
  /** Recommended zoom at which this cluster would expand into individuals. */
  expansionZoom: number
  count: number
  members: Array<ClusterablePoint<T>>
}

export type ClusterEntryOrPoint<T> = IndividualEntry<T> | ClusterEntry<T>

export interface Clusterer<T> {
  /**
   * Get the clusters visible inside `bbox` at the given zoom.
   * The implementation never mutates `points` — callers can reuse
   * the same instance across renders.
   */
  getClusters(bbox: BBox, zoom: number): Array<ClusterEntryOrPoint<T>>
}

export interface CreateClustererOptions {
  /**
   * Minimum number of points in a cell before we merge them into a
   * cluster. Default 2 — a single point in its own cell stays
   * individual.
   */
  minClusterSize?: number
  /**
   * Override the auto-chosen cell size. Useful in tests; in production
   * we derive it from `zoom`.
   */
  cellSizeDegrees?: (zoom: number) => number
}

/**
 * Default zoom → cell-size curve. Tuned so each cell is ~25px at the
 * typical device DPR — dense enough to keep pins from overlapping,
 * loose enough to avoid over-clustering in downtown areas.
 */
function defaultCellSize(zoom: number): number {
  // Zoom  Cell degrees  ≈ km at MSK
  //   6   1.0            111
  //   10  0.1             11
  //   13  0.015           1.7
  //   15  0.005           0.55
  //   17  0.001           0.11
  //   18  0.0005          0.055
  const clamped = Math.max(0, Math.min(22, zoom))
  return Math.max(0.0005, 2 ** (-(clamped - 6)) * 0.5)
}

export function createClusterer<T>(
  points: Array<ClusterablePoint<T>>,
  opts: CreateClustererOptions = {},
): Clusterer<T> {
  const minClusterSize = opts.minClusterSize ?? 2
  const cellSizeFor = opts.cellSizeDegrees ?? defaultCellSize

  return {
    getClusters(bbox, zoom) {
      const cell = cellSizeFor(zoom)
      const buckets = new Map<string, Array<ClusterablePoint<T>>>()

      for (const p of points) {
        if (p.lat < bbox.minLat || p.lat > bbox.maxLat) continue
        if (p.lng < bbox.minLng || p.lng > bbox.maxLng) continue
        const key = bucketKey(p.lat, p.lng, cell)
        const arr = buckets.get(key)
        if (arr) arr.push(p)
        else buckets.set(key, [p])
      }

      const out: Array<ClusterEntryOrPoint<T>> = []
      for (const [key, members] of buckets) {
        if (members.length < minClusterSize) {
          for (const p of members) out.push({ kind: 'INDIVIDUAL', point: p })
          continue
        }
        let sumLat = 0
        let sumLng = 0
        for (const m of members) {
          sumLat += m.lat
          sumLng += m.lng
        }
        out.push({
          kind: 'CLUSTER',
          // Suffix bucket size so the key changes when points leave the cell;
          // React Query and map libraries can use the id as a stable key.
          id: `cluster:${key}:${members.length}`,
          center: { lat: sumLat / members.length, lng: sumLng / members.length },
          // Expansion zoom: jump to the zoom where this cluster's cell would
          // be ~1/4 of its current size, i.e. roughly +2 zoom levels.
          expansionZoom: Math.min(zoom + 2, 20),
          count: members.length,
          members,
        })
      }

      return out
    },
  }
}

function bucketKey(lat: number, lng: number, cellSize: number): string {
  const latCell = Math.floor(lat / cellSize)
  const lngCell = Math.floor(lng / cellSize)
  return `${latCell}:${lngCell}`
}

/**
 * Stringify a bbox to a cache key — used both by React Query and by
 * analytics so the same viewport produces the same key. Rounded to
 * 3 decimals (~100m) so cache fragmentation stays bounded.
 */
export function bboxKey(bbox: BBox): string {
  const r = (v: number) => Math.round(v * 1000) / 1000
  return `${r(bbox.minLat)},${r(bbox.minLng)},${r(bbox.maxLat)},${r(bbox.maxLng)}`
}

/** Server-side `?bbox=` query parameter — `minLat,minLng,maxLat,maxLng`. */
export function bboxQueryParam(bbox: BBox): string {
  return `${bbox.minLat},${bbox.minLng},${bbox.maxLat},${bbox.maxLng}`
}
