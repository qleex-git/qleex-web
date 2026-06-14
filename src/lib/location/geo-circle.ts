import type { LatLng } from './types'

export interface CirclePolygon {
  type: 'Feature'
  properties: Record<string, never>
  geometry: { type: 'Polygon'; coordinates: [number, number][][] }
}

/**
 * GeoJSON Polygon approximating a circle of `radiusKm` around `center`.
 * Equirectangular approximation (lng scaled by cos(lat)) — accurate enough for a
 * service-zone overlay at city/region scale, and cheap (no turf dependency).
 * Coordinates are [lng, lat] per GeoJSON.
 */
export function circlePolygon(center: LatLng, radiusKm: number, points = 64): CirclePolygon {
  const EARTH_KM = 6371
  const latDeg = (radiusKm / EARTH_KM) * (180 / Math.PI)
  const lngDeg = latDeg / Math.max(Math.cos((center.lat * Math.PI) / 180), 1e-6)
  const ring: [number, number][] = []
  for (let i = 0; i <= points; i++) {
    const theta = (i / points) * 2 * Math.PI
    ring.push([center.lng + lngDeg * Math.cos(theta), center.lat + latDeg * Math.sin(theta)])
  }
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } }
}

/** Great-circle distance in km (Haversine) — for the catalog in-range badge. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const EARTH_KM = 6371
  const dLat = ((b.lat - a.lat) * Math.PI) / 180
  const dLng = ((b.lng - a.lng) * Math.PI) / 180
  const lat1 = (a.lat * Math.PI) / 180
  const lat2 = (b.lat * Math.PI) / 180
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}
