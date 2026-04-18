import type { LatLng } from './types'

const EARTH_RADIUS_M = 6_371_000

/** Great-circle distance between two points in meters. */
export function haversineMeters(a: LatLng, b: LatLng): number {
  const φ1 = (a.lat * Math.PI) / 180
  const φ2 = (b.lat * Math.PI) / 180
  const dφ = ((b.lat - a.lat) * Math.PI) / 180
  const dλ = ((b.lng - a.lng) * Math.PI) / 180
  const s =
    Math.sin(dφ / 2) ** 2 +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(dλ / 2) ** 2
  const c = 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s))
  return EARTH_RADIUS_M * c
}

/**
 * Human-readable distance for UI chips. Russian locale.
 *
 * < 1 km → "{m} м" rounded to nearest 10
 * < 10 km → "{k},{d} км" one decimal
 * else → "{k} км" no decimals
 */
export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return ''
  if (meters < 1000) {
    const rounded = Math.max(10, Math.round(meters / 10) * 10)
    return `${rounded} м`
  }
  const km = meters / 1000
  if (km < 10) {
    return `${km.toFixed(1).replace('.', ',')} км`
  }
  return `${Math.round(km)} км`
}
