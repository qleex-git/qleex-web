import type { LatLng, PrecisionLevel } from './types'

/**
 * Precision primitives — mirror of server-side `ST_SnapToGrid` behavior so
 * client-side code can reason about privacy tiers without round-tripping.
 */

/** Approximate grid size (degrees) per precision level. */
const GRID_SIZE: Record<Exclude<PrecisionLevel, 'NONE'>, number> = {
  EXACT: 0,
  GENERALIZED: 0.003, // ~300m at Moscow latitude
  AREA: 0.03,         // ~3km — district / metro cluster
}

/** Number of decimal places allowed in public lat/lng per precision. */
export const PRECISION_DECIMALS: Record<PrecisionLevel, number> = {
  EXACT: 6,
  GENERALIZED: 3,
  AREA: 2,
  NONE: 0,
}

/**
 * Snap a point to the grid for the given precision. Used only for local
 * reasoning (e.g. dedup of recent addresses) — server is the authority
 * when serving data to other viewers.
 */
export function snapToGrid(point: LatLng, precision: PrecisionLevel): LatLng {
  if (precision === 'NONE') return point
  const size = GRID_SIZE[precision]
  if (size === 0) return point
  return {
    lat: Math.round(point.lat / size) * size,
    lng: Math.round(point.lng / size) * size,
  }
}

/** Human-readable description for a PrecisionBadge chip. */
export function describePrecision(level: PrecisionLevel): string {
  switch (level) {
    case 'EXACT': return 'Точный адрес'
    case 'GENERALIZED': return 'Примерный район'
    case 'AREA': return 'Район / метро'
    case 'NONE': return 'Адрес не указан'
  }
}

/** Longer copy for tooltips or inline hints. */
export function explainPrecision(level: PrecisionLevel): string {
  switch (level) {
    case 'EXACT':
      return 'Мастер указал точный адрес — можно строить маршрут до дома.'
    case 'GENERALIZED':
      return 'Мастер принимает дома — точный адрес появится после подтверждения записи.'
    case 'AREA':
      return 'Известен только район. Уточните адрес у мастера в чате.'
    case 'NONE':
      return 'Адрес не указан.'
  }
}

/**
 * Validate that server-returned public coordinates obey the precision cap.
 * Used as a tripwire — if violated, we log + fall back to shortAddress.
 */
export function coordsRespectPrecision(
  point: LatLng,
  level: PrecisionLevel,
): boolean {
  const allowed = PRECISION_DECIMALS[level]
  if (level === 'NONE') return true
  const latDecimals = decimalsOf(point.lat)
  const lngDecimals = decimalsOf(point.lng)
  return latDecimals <= allowed && lngDecimals <= allowed
}

function decimalsOf(n: number): number {
  const s = n.toString()
  const dot = s.indexOf('.')
  return dot < 0 ? 0 : s.length - dot - 1
}
