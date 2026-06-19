import type { Location, PrecisionLevel } from './types'
import { masterFullAddress } from './master-address'
import { isRouteAddressFallbackEnabled } from '@/lib/features'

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
  /** City — combined with `address` into the canonical full display form. */
  city?: string | null
  latitude?: number | null
  longitude?: number | null
  precisionLevel?: PrecisionLevel | string | null
  /** Optional already-provided short form; falls back to `address`. */
  shortAddress?: string | null
  accessNotes?: Record<string, string | null> | null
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

  const providedLevel = (m.precisionLevel ?? null) as PrecisionLevel | null
  const level: PrecisionLevel =
    providedLevel ??
    (!hasCoords
      ? 'NONE'
      : Math.max(decimalsOf(m.latitude!), decimalsOf(m.longitude!)) <= 3
        ? 'GENERALIZED'
        : 'EXACT')

  const isPublic = level === 'EXACT' || level === 'GENERALIZED'

  // Normalise accessNotes: strip nulls/empties so the UI does not render
  // dangling labels for empty entries.
  const accessNotes = m.accessNotes
    ? Object.fromEntries(
        Object.entries(m.accessNotes).filter(([, v]) => typeof v === 'string' && v.length > 0),
      )
    : undefined

  // Canonical full form («г. {city}, {address}») is the single source of truth
  // for both the card heading and the Copy button — so a copied address is
  // always complete, never the city-less stored fragment.
  const fullAddress = masterFullAddress(m) ?? m.address ?? ''

  return {
    displayAddress: fullAddress,
    shortAddress: m.shortAddress ?? undefined,
    lat: hasCoords ? m.latitude! : undefined,
    lng: hasCoords ? m.longitude! : undefined,
    precisionLevel: level,
    geoSource: 'IMPORT',
    accessNotes: accessNotes && Object.keys(accessNotes).length > 0 ? accessNotes : undefined,
    // Coords always allow routing. With the address-fallback flag on, a typed
    // address (no coords) still routes via the provider's free-text search, so
    // «Маршрут» is no longer dead for un-geocoded masters.
    isRouteSafeToOpen: hasCoords || (isRouteAddressFallbackEnabled() && hasAddress),
    isPubliclyVisible: isPublic,
  }
}
