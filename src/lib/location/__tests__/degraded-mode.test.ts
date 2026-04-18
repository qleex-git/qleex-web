import { describe, it, expect } from 'vitest'
import { detectDegradedMode, describeDegraded } from '../degraded-mode'

describe('detectDegradedMode', () => {
  it('returns null for happy-path inputs', () => {
    expect(
      detectDegradedMode({
        precisionLevel: 'EXACT',
        lat: 55.75,
        lng: 37.6,
        tilesLoaded: true,
      }),
    ).toBeNull()
  })

  it('NO_EXACT_COORDS when precisionLevel NONE', () => {
    expect(
      detectDegradedMode({
        precisionLevel: 'NONE',
        tilesLoaded: true,
      }),
    ).toEqual({ kind: 'NO_EXACT_COORDS' })
  })

  it('NO_EXACT_COORDS when lat/lng null', () => {
    expect(
      detectDegradedMode({
        precisionLevel: 'EXACT',
        lat: null,
        lng: null,
        tilesLoaded: true,
      }),
    ).toEqual({ kind: 'NO_EXACT_COORDS' })
  })

  it('TILES_FAILED when tiles did not load', () => {
    expect(
      detectDegradedMode({
        precisionLevel: 'EXACT',
        lat: 55.75,
        lng: 37.6,
        tilesLoaded: false,
      }),
    ).toEqual({ kind: 'TILES_FAILED' })
  })

  it('GEOCODER_FAILED when last ok was >2min ago', () => {
    const now = 1_000_000_000
    expect(
      detectDegradedMode({
        precisionLevel: 'EXACT',
        lat: 55.75,
        lng: 37.6,
        tilesLoaded: true,
        geocoderLastOkAt: now - 3 * 60 * 1000,
        now,
      }),
    ).toEqual({ kind: 'GEOCODER_FAILED' })
  })

  it('PROVIDER_UNAVAILABLE when a probe fails', () => {
    expect(
      detectDegradedMode({
        precisionLevel: 'EXACT',
        lat: 55.75,
        lng: 37.6,
        tilesLoaded: true,
        providerChecks: { yandex: true, '2gis': false },
      }),
    ).toEqual({ kind: 'PROVIDER_UNAVAILABLE', provider: '2gis' })
  })

  it('priority: no-coords wins over tile failure', () => {
    expect(
      detectDegradedMode({
        precisionLevel: 'NONE',
        tilesLoaded: false,
      }),
    ).toEqual({ kind: 'NO_EXACT_COORDS' })
  })
})

describe('describeDegraded', () => {
  it('returns non-empty copy for every mode', () => {
    expect(describeDegraded({ kind: 'NO_EXACT_COORDS' })).toMatch(/адрес/i)
    expect(describeDegraded({ kind: 'TILES_FAILED' })).toMatch(/Карта/)
    expect(describeDegraded({ kind: 'GEOCODER_FAILED' })).toMatch(/Подсказки|вручную/)
    expect(describeDegraded({ kind: 'PROVIDER_UNAVAILABLE', provider: 'yandex' })).toContain('yandex')
  })
})
