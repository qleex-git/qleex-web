/**
 * Location domain model — single source of truth for every location-aware
 * surface in Qleex (master profiles, salons, bookings, client saved addresses).
 *
 * Every entity with coordinates carries `precisionLevel` + `geoSource` so
 * privacy enforcement and UX logic stay consistent from DB to pin render.
 *
 * See docs/location-surface-audit.md for the privacy matrix that drives
 * `precisionLevel` per viewer.
 */

/** How precise the coordinates in a Location are allowed to be. */
export type PrecisionLevel =
  | 'EXACT'         // Point coordinates, full street address
  | 'GENERALIZED'   // ST_SnapToGrid 300m — for private home masters to anon viewers
  | 'AREA'          // District/metro only, no coordinates ("Рядом с метро Тверская")
  | 'NONE'          // Text-only, no coordinates (e.g. legacy or opt-out)

/** Label for a stored/displayed location. Drives icon, copy, quick-pick chip. */
export type PlaceLabel =
  | 'HOME'
  | 'WORK'
  | 'OTHER'
  | 'SALON'
  | 'MASTER_STUDIO'
  | 'MASTER_HOME'

/**
 * Origin of the coordinates — mirror of `com.qleex.masters.enums.GeoSource`.
 * Used for audit trail and quality scoring (Phase 6).
 */
export type GeoSource =
  | 'MANUAL'            // user typed / dragged manually
  | 'DADATA'            // DaData suggest/geolocate
  | 'BROWSER'           // navigator.geolocation.getCurrentPosition
  | 'GEOCODER_REVERSE'  // DaData reverse after drag
  | 'IMPORT'            // bulk seed / migration
  | 'ADMIN_OVERRIDE'    // admin fixed a LOW_CONFIDENCE entry

/** Simple point pair. */
export interface LatLng {
  lat: number
  lng: number
}

/** Geographic bounding box used for viewport-scoped queries. */
export interface BBox {
  minLat: number
  minLng: number
  maxLat: number
  maxLng: number
}

/**
 * Optional arrival details attached to a Location.
 * Only revealed together with exact coordinates (see privacy matrix).
 */
export interface AccessNotes {
  entrance?: string     // "2-й подъезд"
  floor?: string        // "3 этаж"
  apartment?: string    // "кв. 47" / "офис 301"
  intercom?: string     // "#47 → B"
  parkingHint?: string
  comment?: string      // free-form arrival guidance (≤200 chars in UI)
}

/**
 * The canonical Location object. Every address-aware API response and every
 * form that captures a location emits exactly this shape.
 *
 * Invariants (server-enforced):
 * - `displayAddress` is always present (may equal `landmarkFallback` for AREA).
 * - `lat`/`lng` present iff `precisionLevel !== 'NONE'`.
 * - `accessNotes` returned only when `isRouteSafeToOpen === true` AND viewer
 *   is authorized (see privacy matrix in docs/location-surface-audit.md).
 * - For `GENERALIZED`, lat/lng are already snapped server-side — UI does not
 *   need to re-snap.
 */
export interface Location {
  displayAddress: string
  /** Short form for chips/cards, e.g. "Тверская, 12". Optional; client
   * falls back to a derived short address if missing. */
  shortAddress?: string
  lat?: number
  lng?: number
  precisionLevel: PrecisionLevel
  placeLabel?: PlaceLabel
  geoSource: GeoSource
  accessNotes?: AccessNotes
  /** "Рядом с метро Тверская" — used when reverse geocode confidence is low
   *  or when precisionLevel is AREA. Client prefers this over a vague
   *  displayAddress in UI. */
  landmarkFallback?: string
  /** True when route apps can be opened with (lat,lng) or with the address. */
  isRouteSafeToOpen: boolean
  /** True when the full coordinates are allowed to leave this viewer's
   *  device (analytics, sharing). Anon-viewed GENERALIZED => false. */
  isPubliclyVisible: boolean
}

/** Saved client address — personal, never leaves the owner's session. */
export interface SavedAddress extends Location {
  id: string
  label: Exclude<PlaceLabel, 'SALON' | 'MASTER_STUDIO' | 'MASTER_HOME'>
  title?: string   // user-set nickname, e.g. "Дача"
  createdAt: string
  updatedAt: string
}

/** Recent address — client-side only (localStorage), no DB row. */
export interface RecentAddress {
  hash: string     // dedup key: `${short}|${lat3}|${lng3}`
  location: Location
  usedAt: string
}
