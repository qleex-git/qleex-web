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
 * Origin of the coordinates. This is a SUPERSET of the backend
 * `com.qleex.masters.enums.GeoSource` ({MANUAL, BROWSER, GEOCODER, IMPORT}) — NOT a
 * 1:1 mirror. DADATA/GEOCODER_REVERSE must be normalized to GEOCODER and
 * ADMIN_OVERRIDE to a trusted value BEFORE sending (see normalizeGeoSource); an
 * unmapped value would be rejected by the backend Jackson deserializer (400).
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
  /** User-set nickname for a saved client address ("Дача"). Only meaningful for
   *  client saved addresses; ignored for master/salon. */
  title?: string
  geoSource: GeoSource
  accessNotes?: AccessNotes
  /** "Рядом с метро Тверская" — used when reverse geocode confidence is low
   *  or when precisionLevel is AREA. Client prefers this over a vague
   *  displayAddress in UI. */
  landmarkFallback?: string
  /** Canonical DaData/ГАР ids of the resolved address — stable de-dup key,
   *  provider-independent. Present only for a geocoder-resolved point. */
  fiasId?: string
  kladrId?: string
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
  // `title` (user-set nickname, e.g. "Дача") is inherited from Location.
  createdAt: string
  updatedAt: string
}

/** Recent address — client-side only (localStorage), no DB row. */
export interface RecentAddress {
  hash: string     // dedup key: `${short}|${lat3}|${lng3}`
  location: Location
  usedAt: string
}

// ────────────────────────────────────────────────────────────────────────
// Derived states (mirror of com.qleex.location.*)
//
// These are computed by the backend on read and optionally recomputed on
// the client for optimistic previews in AddressPicker / admin dashboard.
// Keep the shape in lockstep with (all in com.qleex.location.LocationModels):
//   * com.qleex.location.ArrivalReadiness (enum)
//   * com.qleex.location.ListingConsistency (data class)
//   * com.qleex.location.LocationQualityScore (data class)
// `DegradedMode` (below) is FE-only — map/routing failure modes with no
// backend counterpart; do not look for a Kotlin type to sync it against.
// ────────────────────────────────────────────────────────────────────────

/**
 * Is the address "arrival-ready" — can a client realistically show up without
 * the master having to walk them in? Drives the badge on master profile,
 * salon edit, booking detail and admin quality dashboard.
 */
export type ArrivalReadiness =
  | 'READY'             // EXACT + entrance filled + high confidence + fresh
  | 'NEEDS_DETAILS'     // EXACT but accessNotes incomplete
  | 'LOW_CONFIDENCE'    // pin set but geocoder unsure
  | 'STALE'             // geo_updated_at > 180d
  | 'PRIVACY_HIDDEN'    // viewer sees GENERALIZED projection

export type ListingIssue =
  | 'NAME_UNCANONICAL'
  | 'ADDRESS_NON_DADATA'
  | 'NO_LANDMARK'
  | 'NO_ENTRANCE'
  | 'NO_PHONE'
  | 'NO_HOURS'
  | 'COORDINATES_STALE'

/** Salon-only grade for Yandex Maps / 2GIS / Google Business Profile readiness. */
export interface ListingConsistency {
  score: number           // 0..100
  issues: ListingIssue[]
}

export type QualitySuggestionCode =
  | 'ADD_ENTRANCE'
  | 'VERIFY_COORDS'
  | 'UPDATE_STALE'
  | 'ADD_LANDMARK'
  | 'NORMALIZE_DADATA'

export interface QualitySuggestion {
  code: QualitySuggestionCode
  message: string
  scoreImpact: number
}

export interface LocationQualityBreakdown {
  precision: number    // 0..30
  source: number       // 0..15
  recency: number      // 0..15
  accessNotes: number  // 0..20
  landmark: number     // 0..10
  confidence: number   // 0..10
}

/** Composite 0..100 score + actionable nudges. */
export interface LocationQualityScore {
  score: number
  breakdown: LocationQualityBreakdown
  arrivalReadiness: ArrivalReadiness
  listingConsistency: ListingConsistency | null
  suggestions: QualitySuggestion[]
}

/**
 * First-class failure modes for the map/routing pipeline. When the user
 * hits one of these, we render a graceful fallback instead of a blank map.
 */
export type DegradedMode =
  | { kind: 'TILES_FAILED'; retryAfter?: number }
  | { kind: 'GEOCODER_FAILED' }
  | { kind: 'PROVIDER_UNAVAILABLE'; provider: string }
  | { kind: 'NO_EXACT_COORDS' }

/** Route opening choice: from+mode+provider remembered in localStorage. */
export interface RoutePlan {
  from: {
    type: 'CURRENT' | 'HOME' | 'WORK' | 'SAVED' | 'MANUAL'
    location: Location
  }
  to: Location
  mode: 'CAR' | 'PUBLIC' | 'WALK' | 'TAXI'
  provider: 'YANDEX_MAPS' | 'YANDEX_GO' | '2GIS' | 'GOOGLE_MAPS' | 'IOS_MAPS' | 'ANDROID_GEO'
  fallback: 'SHOW_AREA' | null
}
