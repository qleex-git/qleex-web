import type { GeoSource } from './types'

/**
 * Backend GeoSource enum (Jackson) — narrower than the frontend `GeoSource`
 * superset. The picker emits richer provenance (DADATA, GEOCODER_REVERSE,
 * ADMIN_OVERRIDE) for FE audit; the server accepts only these four.
 */
export type BackendGeoSource = 'MANUAL' | 'BROWSER' | 'GEOCODER' | 'IMPORT'

/**
 * Single canonical FE→backend mapping (was duplicated 4× across master
 * onboarding/profile, client addresses and salon — and they DISAGREED on
 * ADMIN_OVERRIDE: master→GEOCODER, client→MANUAL). Canonical = GEOCODER: an
 * admin-fixed point is trusted, so it must not re-flag the address for
 * verification (which MANUAL would). Safe to unify because the pickers never
 * emit ADMIN_OVERRIDE — only an admin tool does — so the branch is dead from
 * every user-facing surface; this only removes the inconsistency.
 *
 * DaData variants → GEOCODER so the server deserializes them (else HTTP 400
 * "Cannot deserialize value of type GeoSource").
 */
export function normalizeGeoSourceForBackend(source: GeoSource | undefined): BackendGeoSource {
  switch (source) {
    case 'DADATA':
    case 'GEOCODER_REVERSE':
    case 'ADMIN_OVERRIDE':
      return 'GEOCODER'
    case 'BROWSER':
      return 'BROWSER'
    case 'IMPORT':
      return 'IMPORT'
    default:
      return 'MANUAL'
  }
}

/** Backend→FE on read. GEOCODER is lossy (backend lost DADATA vs reverse) → DADATA.
 *  Accepts null — backend `Salon.geoSource` is nullable; null → MANUAL. */
export function denormalizeGeoSourceFromBackend(source: BackendGeoSource | null | undefined): GeoSource {
  switch (source) {
    case 'GEOCODER':
      return 'DADATA'
    case 'BROWSER':
      return 'BROWSER'
    case 'IMPORT':
      return 'IMPORT'
    default:
      return 'MANUAL'
  }
}
