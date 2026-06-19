import type { LatLng } from './types'
import type { RouteProvider } from './analytics'

/**
 * Single source of truth for outbound "построить маршрут" deep links.
 *
 * Coordinate order is INCONSISTENT across providers and is the #1 footgun, so it
 * lives in ONE place with a test locking each order (see route-links.test.ts):
 *   - Yandex web `rtext`  → lat,lng  (tilde-separated from~to)
 *   - Yandex Go taxi      → end-lat / end-lon
 *   - 2GIS web            → lng,lat  (lon FIRST — opposite of Yandex)
 *   - Google / Apple      → lat,lng
 *
 * Deep-linking (launching the provider's own app/site) is licence-clean — it is
 * NOT the Yandex tile/data redistribution the project rejected; no map data is
 * served from our side.
 */

export type TransportMode = 'car' | 'public' | 'walk' | 'taxi'

/**
 * URL-encode a free-text address for a route link. `encodeURIComponent` leaves
 * `~` unescaped (it's RFC-3986 unreserved), but Yandex Maps uses `~` as the
 * `from~to` separator in `rtext` — an address containing `~` would otherwise
 * split into bogus segments. Encode it everywhere for consistency.
 */
const encAddress = (address: string): string => encodeURIComponent(address).replace(/~/g, '%7E')

/** Yandex Maps web route-type code. Taxi has no web routing type → falls to auto
 *  (the dedicated Яндекс Go provider handles taxi). */
const YANDEX_RTT: Record<TransportMode, string> = { car: 'auto', public: 'mt', walk: 'pd', taxi: 'auto' }

/** 2GIS web route-search segment. No taxi mode → falls to car (provider hidden for taxi). */
const TWO_GIS_TYPE: Record<TransportMode, string> = { car: 'car', public: 'bus', walk: 'pedestrian', taxi: 'car' }

export interface RouteLinkArgs {
  /**
   * Destination coordinates. Optional: when absent (a master typed an address
   * but was never geocoded) providers that support free-text routing fall back
   * to `address`. Coords always win when present.
   */
  dst?: LatLng | null
  /** Origin; null → the provider asks / uses device-current. */
  src?: LatLng | null
  mode?: TransportMode
  /**
   * Free-text address. Used by Apple/Google for the `q`/query, AND as the
   * coordinate-less routing fallback for Yandex Maps / 2GIS / Google / Apple
   * when `dst` is missing. Yandex Go (taxi) needs a point → no address fallback.
   */
  address?: string
}

/** Provider → URL builder. The only place provider URL shapes are defined.
 *  A builder returns null when it cannot honour the request (e.g. taxi with no
 *  coordinates) so callers can filter it out of the chooser. */
export const ROUTE_LINK_BUILDERS: Record<
  Extract<RouteProvider, 'yandex_maps' | 'yandex_go' | 'two_gis' | 'apple_maps' | 'google_maps'>,
  (args: RouteLinkArgs) => string | null
> = {
  // rtext = `from~to`, each `lat,lng` (lat FIRST); empty `from` = "from current".
  // No coords → route to the free-text address (Yandex resolves it server-side).
  yandex_maps: ({ dst, src, mode = 'car', address }) => {
    const from = src ? `${src.lat}%2C${src.lng}` : ''
    if (!dst) {
      return address
        ? `https://yandex.ru/maps/?rtext=${from}~${encAddress(address)}&rtt=${YANDEX_RTT[mode]}`
        : null
    }
    return `https://yandex.ru/maps/?rtext=${from}~${dst.lat}%2C${dst.lng}&rtt=${YANDEX_RTT[mode]}`
  },
  // Яндекс Go taxi scheme (app-only). Taxi needs a concrete drop-off point →
  // no free-text fallback; returns null when coords are absent (filtered out).
  yandex_go: ({ dst, src }) => {
    if (!dst) return null
    const from = src ? `&start-lat=${src.lat}&start-lon=${src.lng}` : ''
    return `yandextaxi://route?end-lat=${dst.lat}&end-lon=${dst.lng}${from}`
  },
  // 2GIS expects lng,lat (lon FIRST). No coords → open a 2GIS search on the
  // address (2GIS has no text-routing URL, so search is the graceful fallback).
  two_gis: ({ dst, src, mode = 'car', address }) => {
    if (!dst) return address ? `https://2gis.ru/search/${encAddress(address)}` : null
    const from = src ? `from/${src.lng},${src.lat}/` : ''
    return `https://2gis.ru/routeSearch/rsType/${TWO_GIS_TYPE[mode]}/${from}to/${dst.lng},${dst.lat}`
  },
  apple_maps: ({ dst, address }) => {
    if (!dst) return address ? `https://maps.apple.com/?daddr=${encAddress(address)}` : null
    return `https://maps.apple.com/?daddr=${dst.lat},${dst.lng}${address ? `&q=${encAddress(address)}` : ''}`
  },
  google_maps: ({ dst, src, mode = 'car', address }) => {
    const travelmode = mode === 'public' ? 'transit' : mode === 'walk' ? 'walking' : 'driving'
    if (!dst) {
      // Google accepts a free-text `destination` (geocoded on their side).
      return address
        ? `https://www.google.com/maps/dir/?api=1&destination=${encAddress(address)}&travelmode=${travelmode}`
        : null
    }
    const origin = src ? `&origin=${src.lat},${src.lng}` : ''
    return `https://www.google.com/maps/dir/?api=1&destination=${dst.lat},${dst.lng}${origin}&travelmode=${travelmode}`
  },
}

export type RouteLinkProvider = keyof typeof ROUTE_LINK_BUILDERS

/** Build a route URL for a provider, or null if the provider has no builder or
 *  cannot honour the request (e.g. address-only routing it doesn't support). */
export function buildRouteUrl(provider: RouteProvider, args: RouteLinkArgs): string | null {
  const builder = ROUTE_LINK_BUILDERS[provider as RouteLinkProvider]
  return builder ? builder(args) : null
}
