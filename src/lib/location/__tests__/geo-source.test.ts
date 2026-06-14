import { describe, it, expect } from 'vitest'
import { normalizeGeoSourceForBackend, denormalizeGeoSourceFromBackend } from '../geo-source'
import type { GeoSource } from '../types'

describe('normalizeGeoSourceForBackend — canonical 6→4 table', () => {
  const cases: Array<[GeoSource | undefined, string]> = [
    ['DADATA', 'GEOCODER'],
    ['GEOCODER_REVERSE', 'GEOCODER'],
    ['ADMIN_OVERRIDE', 'GEOCODER'], // canonical: trusted admin point, not MANUAL
    ['BROWSER', 'BROWSER'],
    ['IMPORT', 'IMPORT'],
    ['MANUAL', 'MANUAL'],
    [undefined, 'MANUAL'],
  ]
  it.each(cases)('%s → %s', (input, expected) => {
    expect(normalizeGeoSourceForBackend(input)).toBe(expected)
  })
})

describe('denormalizeGeoSourceFromBackend', () => {
  it.each([
    ['GEOCODER', 'DADATA'],
    ['BROWSER', 'BROWSER'],
    ['IMPORT', 'IMPORT'],
    ['MANUAL', 'MANUAL'],
    [undefined, 'MANUAL'],
    [null, 'MANUAL'], // Salon.geoSource is nullable
  ] as const)('%s → %s', (input, expected) => {
    expect(denormalizeGeoSourceFromBackend(input)).toBe(expected)
  })
})
