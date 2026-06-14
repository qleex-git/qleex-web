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

/** Yandex Maps web route-type code. Taxi has no web routing type → falls to auto
 *  (the dedicated Яндекс Go provider handles taxi). */
const YANDEX_RTT: Record<TransportMode, string> = { car: 'auto', public: 'mt', walk: 'pd', taxi: 'auto' }

/** 2GIS web route-search segment. No taxi mode → falls to car (provider hidden for taxi). */
const TWO_GIS_TYPE: Record<TransportMode, string> = { car: 'car', public: 'bus', walk: 'pedestrian', taxi: 'car' }

export interface RouteLinkArgs {
  dst: LatLng
  /** Origin; null → the provider asks / uses device-current. */
  src?: LatLng | null
  mode?: TransportMode
  /** Free-text address — only Apple/Google make use of it. */
  address?: string
}

/** Provider → URL builder. The only place provider URL shapes are defined. */
export const ROUTE_LINK_BUILDERS: Record<
  Extract<RouteProvider, 'yandex_maps' | 'yandex_go' | 'two_gis' | 'apple_maps' | 'google_maps'>,
  (args: RouteLinkArgs) => string
> = {
  // rtext = `from~to`, each `lat,lng` (lat FIRST); empty `from` = "from current".
  yandex_maps: ({ dst, src, mode = 'car' }) => {
    const from = src ? `${src.lat}%2C${src.lng}` : ''
    return `https://yandex.ru/maps/?rtext=${from}~${dst.lat}%2C${dst.lng}&rtt=${YANDEX_RTT[mode]}`
  },
  // Яндекс Go taxi scheme (app-only).
  yandex_go: ({ dst, src }) => {
    const from = src ? `&start-lat=${src.lat}&start-lon=${src.lng}` : ''
    return `yandextaxi://route?end-lat=${dst.lat}&end-lon=${dst.lng}${from}`
  },
  // 2GIS expects lng,lat (lon FIRST).
  two_gis: ({ dst, src, mode = 'car' }) => {
    const from = src ? `from/${src.lng},${src.lat}/` : ''
    return `https://2gis.ru/routeSearch/rsType/${TWO_GIS_TYPE[mode]}/${from}to/${dst.lng},${dst.lat}`
  },
  apple_maps: ({ dst, address }) =>
    `https://maps.apple.com/?daddr=${dst.lat},${dst.lng}${address ? `&q=${encodeURIComponent(address)}` : ''}`,
  google_maps: ({ dst, src, mode = 'car' }) => {
    const travelmode = mode === 'public' ? 'transit' : mode === 'walk' ? 'walking' : 'driving'
    const origin = src ? `&origin=${src.lat},${src.lng}` : ''
    return `https://www.google.com/maps/dir/?api=1&destination=${dst.lat},${dst.lng}${origin}&travelmode=${travelmode}`
  },
}

export type RouteLinkProvider = keyof typeof ROUTE_LINK_BUILDERS

/** Build a route URL for a provider, or null if the provider has no builder. */
export function buildRouteUrl(provider: RouteProvider, args: RouteLinkArgs): string | null {
  const builder = ROUTE_LINK_BUILDERS[provider as RouteLinkProvider]
  return builder ? builder(args) : null
}
