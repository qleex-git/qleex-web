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
