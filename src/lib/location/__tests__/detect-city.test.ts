import { describe, it, expect, vi, beforeEach } from 'vitest'
import { resolveCityFromPoint } from '../detect-city'
import type { AddressSuggestion } from '../geocoding'

vi.mock('../geocoding', () => ({ reverseGeocode: vi.fn() }))
import { reverseGeocode } from '../geocoding'

const mockReverse = vi.mocked(reverseGeocode)
const point = { lat: 55.75, lng: 37.62 }

function suggestion(city: string | undefined, qc?: string): AddressSuggestion {
  return { value: city ?? '', data: { city, qc_geo: qc } } as unknown as AddressSuggestion
}

describe('resolveCityFromPoint — confidence gating', () => {
  beforeEach(() => mockReverse.mockReset())

  it('served city + determined qc + accurate fix → high', async () => {
    mockReverse.mockResolvedValue(suggestion('Москва', '0'))
    expect(await resolveCityFromPoint(point, 40)).toEqual({
      city: expect.objectContaining({ name: 'Москва' }),
      confidence: 'high',
    })
  })

  it('matches a non-Moscow served city by Russian name', async () => {
    mockReverse.mockResolvedValue(suggestion('Чебоксары', '2'))
    const r = await resolveCityFromPoint(point, 200)
    expect(r.city?.name).toBe('Чебоксары')
    expect(r.confidence).toBe('high') // street-grade qc → safe to pin
  })

  it('city-centroid-only qc_geo (4) → low (satellite-town misattribution guard)', async () => {
    // DaData often attributes a satellite settlement to its oblast capital with
    // qc_geo=4; even a tight accuracy must NOT silently pin — confirm instead.
    mockReverse.mockResolvedValue(suggestion('Москва', '4'))
    expect((await resolveCityFromPoint(point, 4000)).confidence).toBe('low')
  })

  it('coarse fix (desktop WiFi/IP) → low even with a resolved city', async () => {
    mockReverse.mockResolvedValue(suggestion('Москва', '0'))
    expect((await resolveCityFromPoint(point, 50_000)).confidence).toBe('low')
  })

  it('undetermined qc_geo (5) → low', async () => {
    mockReverse.mockResolvedValue(suggestion('Москва', '5'))
    expect((await resolveCityFromPoint(point, 30)).confidence).toBe('low')
  })

  it('point outside served city list → city null (keep current)', async () => {
    mockReverse.mockResolvedValue(suggestion('Париж', '0'))
    expect(await resolveCityFromPoint(point, 30)).toEqual({ city: null, confidence: 'low' })
  })

  it('reverse-geocode miss → city null', async () => {
    mockReverse.mockResolvedValue(null)
    expect(await resolveCityFromPoint(point)).toEqual({ city: null, confidence: 'low' })
  })

  it('missing accuracy is treated as acceptable (not coarse)', async () => {
    mockReverse.mockResolvedValue(suggestion('Москва', '1'))
    expect((await resolveCityFromPoint(point, null)).confidence).toBe('high')
  })
})
