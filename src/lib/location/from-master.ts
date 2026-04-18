import type { Location, PrecisionLevel } from './types'

/**
 * Shim: legacy master DTOs expose `address`, `latitude`, `longitude` as
 * separate fields. Until backend serves the full Location model we
 * construct one here so the new `LocationCard` / `DirectionsButton`
 * components can be used immediately.
 *
 * Precision is inferred conservatively:
 * - If BE already snapped coords (decimals ≤ 3) → GENERALIZED
 * - If coords present and address non-empty → EXACT
 * - If address only → NONE
 * - If nothing → null
 *
 * Once the backend serializes a `Location` directly on the DTO, delete
 * this helper and read the canonical field.
 */
export interface LegacyMasterLocationFields {
  address?: string | null
  latitude?: number | null
  longitude?: number | null
  precisionLevel?: PrecisionLevel | null
  /** Optional already-provided short form; falls back to `address`. */
  shortAddress?: string | null
}

function decimalsOf(n: number): number {
  const s = n.toString()
  const dot = s.indexOf('.')
  return dot < 0 ? 0 : s.length - dot - 1
}

export function locationFromMaster(m: LegacyMasterLocationFields): Location | null {
  const hasAddress = !!m.address && m.address.trim().length > 0
  const hasCoords = m.latitude != null && m.longitude != null
  if (!hasAddress && !hasCoords) return null

  const level: PrecisionLevel =
    m.precisionLevel ??
    (!hasCoords
      ? 'NONE'
      : Math.max(decimalsOf(m.latitude!), decimalsOf(m.longitude!)) <= 3
        ? 'GENERALIZED'
        : 'EXACT')

  const isPublic = level === 'EXACT' || level === 'GENERALIZED'
  return {
    displayAddress: m.address ?? '',
    shortAddress: m.shortAddress ?? undefined,
    lat: hasCoords ? m.latitude! : undefined,
    lng: hasCoords ? m.longitude! : undefined,
    precisionLevel: level,
    geoSource: 'IMPORT',
    isRouteSafeToOpen: hasCoords,
    isPubliclyVisible: isPublic,
  }
}
