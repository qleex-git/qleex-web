import { describe, it, expect } from 'vitest'
import { buildRouteUrl } from '../route-links'

const dst = { lat: 55.76, lng: 37.64 }
const src = { lat: 55.74, lng: 37.6 }

// Coordinate order is provider-specific and easy to flip — lock each one.
describe('route-links — provider coordinate order', () => {
  it('Yandex Maps: rtext from~to, lat,lng (lat first)', () => {
    expect(buildRouteUrl('yandex_maps', { dst, src, mode: 'public' })).toBe(
      'https://yandex.ru/maps/?rtext=55.74%2C37.6~55.76%2C37.64&rtt=mt',
    )
    // empty origin = "from current"
    expect(buildRouteUrl('yandex_maps', { dst })).toBe(
      'https://yandex.ru/maps/?rtext=~55.76%2C37.64&rtt=auto',
    )
  })

  it('Яндекс Go: end-lat / end-lon (+ start-* when origin set)', () => {
    expect(buildRouteUrl('yandex_go', { dst })).toBe('yandextaxi://route?end-lat=55.76&end-lon=37.64')
    expect(buildRouteUrl('yandex_go', { dst, src })).toBe(
      'yandextaxi://route?end-lat=55.76&end-lon=37.64&start-lat=55.74&start-lon=37.6',
    )
  })

  it('2GIS: lng,lat (lon FIRST — opposite of Yandex)', () => {
    expect(buildRouteUrl('two_gis', { dst })).toBe('https://2gis.ru/routeSearch/rsType/car/to/37.64,55.76')
    expect(buildRouteUrl('two_gis', { dst, src, mode: 'walk' })).toBe(
      'https://2gis.ru/routeSearch/rsType/pedestrian/from/37.6,55.74/to/37.64,55.76',
    )
  })

  it('Google: destination lat,lng + travelmode', () => {
    expect(buildRouteUrl('google_maps', { dst, mode: 'public' })).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=55.76,37.64&travelmode=transit',
    )
  })

  it('Apple: daddr lat,lng (+ q address)', () => {
    expect(buildRouteUrl('apple_maps', { dst, address: 'ул. Тверская, 1' })).toBe(
      'https://maps.apple.com/?daddr=55.76,37.64&q=%D1%83%D0%BB.%20%D0%A2%D0%B2%D0%B5%D1%80%D1%81%D0%BA%D0%B0%D1%8F%2C%201',
    )
  })

  it('returns null for a provider without a builder', () => {
    expect(buildRouteUrl('system_fallback', { dst })).toBeNull()
  })
})

// Address-only routing: master typed an address but was never geocoded (no
// dst). Providers that can route/search by free text must fall back to it;
// Яндекс Go (taxi, needs a point) must return null so callers filter it out.
describe('route-links — address-only fallback (no coords)', () => {
  const address = 'г. Чебоксары, ул. Ленина, 31'
  // Mirror production's encAddress (encodeURIComponent + ~ → %7E) so a
  // tilde-containing address would surface as a failure, not a false pass.
  const enc = encodeURIComponent(address).replace(/~/g, '%7E')

  it('Yandex Maps: routes to the free-text address via rtext', () => {
    expect(buildRouteUrl('yandex_maps', { address })).toBe(
      `https://yandex.ru/maps/?rtext=~${enc}&rtt=auto`,
    )
    // honours mode + origin
    expect(buildRouteUrl('yandex_maps', { address, src, mode: 'walk' })).toBe(
      `https://yandex.ru/maps/?rtext=55.74%2C37.6~${enc}&rtt=pd`,
    )
  })

  it('Google: free-text destination + travelmode', () => {
    expect(buildRouteUrl('google_maps', { address, mode: 'public' })).toBe(
      `https://www.google.com/maps/dir/?api=1&destination=${enc}&travelmode=transit`,
    )
  })

  it('Apple: daddr with the free-text address', () => {
    expect(buildRouteUrl('apple_maps', { address })).toBe(`https://maps.apple.com/?daddr=${enc}`)
  })

  it('2GIS: search fallback (no text-routing URL exists)', () => {
    expect(buildRouteUrl('two_gis', { address })).toBe(`https://2gis.ru/search/${enc}`)
  })

  it('Яндекс Go: null without coords (taxi needs a drop-off point)', () => {
    expect(buildRouteUrl('yandex_go', { address })).toBeNull()
  })

  it('encodes the ~ in an address so it never splits the Yandex rtext from~to', () => {
    const url = buildRouteUrl('yandex_maps', { address: 'БЦ Альфа ~ корпус 2' })
    expect(url).not.toBeNull()
    // Exactly one separator tilde (the leading `~` before the destination); the
    // address tilde must be percent-encoded as %7E.
    expect(url!.match(/~/g)?.length).toBe(1)
    expect(url).toContain('%7E')
  })

  it('all coord-routing providers return null when neither coords nor address given', () => {
    expect(buildRouteUrl('yandex_maps', {})).toBeNull()
    expect(buildRouteUrl('google_maps', {})).toBeNull()
    expect(buildRouteUrl('apple_maps', {})).toBeNull()
    expect(buildRouteUrl('two_gis', {})).toBeNull()
    expect(buildRouteUrl('yandex_go', {})).toBeNull()
  })
})
