import { track } from '@/lib/analytics'
import type { BBox, PlaceLabel, PrecisionLevel } from './types'

/**
 * Typed analytics events for the Location OS. Every map/location interaction
 * goes through this module — never call `track('map_...')` inline. The
 * indirection keeps the event catalog grep'able and renames safe.
 */

export type LocationContext =
  | 'catalog_map'
  | 'catalog_list'
  | 'master_onboarding'
  | 'master_profile_edit'
  | 'master_profile_public'
  | 'salon_onboarding'
  | 'salon_profile_edit'
  | 'salon_page'
  | 'booking_create'
  | 'booking_detail'
  | 'client_saved_addresses'
  | 'home_nearby_section'

export type RouteProvider =
  | 'yandex_maps'
  | 'yandex_go'
  | 'two_gis'
  | 'google_maps'
  | 'apple_maps'
  | 'system_fallback'

export type PickerMethod =
  | 'dadata'
  | 'geolocate'
  | 'saved'
  | 'recent'
  | 'drag'
  | 'manual'

export function trackMapViewportChanged(args: {
  bbox: BBox
  zoom: number
  reason: 'user_pan' | 'user_zoom' | 'programmatic'
}) {
  track('map_viewport_changed', args)
}

export function trackMapPinClicked(args: {
  entityType: 'master' | 'salon' | 'cluster'
  entityId?: string
  source: 'direct' | 'cluster_expand'
}) {
  track('map_pin_clicked', args)
}

export function trackMapClusterExpanded(args: {
  clusterSize: number
  zoomBefore: number
  zoomAfter: number
}) {
  track('map_cluster_expanded', args)
}

export function trackMapSearchThisAreaClicked(args: { bbox: BBox }) {
  track('map_search_this_area_clicked', args)
}

export function trackLocationPickerOpened(args: { context: LocationContext }) {
  track('location_picker_opened', args)
}

export function trackLocationPickerMethod(args: {
  method: PickerMethod
  context: LocationContext
}) {
  track('location_picker_method', args)
}

export function trackLocationPickerConfirmed(args: {
  precisionLevel: PrecisionLevel
  hasAccessNotes: boolean
  context: LocationContext
  method: PickerMethod
}) {
  track('location_picker_confirmed', args)
}

export function trackSavedAddressUsed(args: {
  label: PlaceLabel
  context: LocationContext
}) {
  track('saved_address_used', args)
}

export function trackSavedAddressCreated(args: { label: PlaceLabel }) {
  track('saved_address_created', args)
}

export function trackSavedAddressDeleted(args: { label: PlaceLabel }) {
  track('saved_address_deleted', args)
}

export function trackDirectionsOpened(args: {
  provider: RouteProvider
  context: LocationContext
  entityType: 'master' | 'salon' | 'saved_address'
  entityId?: string
}) {
  track('directions_opened', args)
}

/**
 * Active GPS city-detection funnel. `requested` (with `source`) feeds the
 * opt-in rate (prompt-shown vs granted); the terminal outcomes
 * (`high`/`low`/`notfound`/`denied`/`unsupported`) feed the detection-quality
 * ratio. No coordinates are ever sent — outcome labels only.
 */
export function trackCityDetect(args: {
  outcome: 'requested' | 'high' | 'low' | 'notfound' | 'denied' | 'unsupported' | 'dismissed'
  // `granted` = requested from an already-granted state; `prompt` = via the soft
  // explainer; `denied-retry` = requested despite a queried `denied` (we attempt
  // anyway, because that state is unreliable across engines). Keeping the last
  // distinct stops it from inflating the "granted" opt-in bucket.
  source?: 'granted' | 'prompt' | 'denied-retry'
}) {
  track('city_detect', args)
}

/**
 * Travel city-mismatch nudge funnel: `shown` when the "Вы сейчас в …?" plate
 * surfaces (granted GPS disagreed with the pinned city), `switch`/`stay` on the
 * user's choice. City ids only — no coordinates.
 */
export function trackTravelNudge(args: {
  outcome: 'shown' | 'switch' | 'stay'
  fromCityId?: string
  toCityId?: string
}) {
  track('city_travel_nudge', args)
}

/**
 * Denied-permission recovery guide opened. `browser` is the coarse family the
 * guide was tailored to; feeds "which browsers strand users most".
 */
export function trackLocationHelpOpened(args: {
  browser: string
  source?: 'detect_denied' | 'detect_unsupported'
}) {
  track('location_help_opened', args)
}

/** Catalog radius chip pick. `null` = «Рядом» (radius cap cleared). */
export function trackRadiusFilter(args: { radiusKm: number | null }) {
  track('catalog_radius_filter', args)
}

/** Catalog metro/district filter pick or reset (no free-text — the chosen
 *  landmark name is a public, low-cardinality value). */
export function trackMetroDistrictFilter(args: {
  outcome: 'metro' | 'district' | 'reset'
  name?: string
}) {
  track('catalog_metro_district_filter', args)
}
