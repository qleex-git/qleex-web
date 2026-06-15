import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  reverseGeocode,
  abortPendingReverseGeocodes,
  landmarkFromSuggestion,
  isHighConfidence,
  formatShortAddress,
  searchAddress,
  searchHouses,
  precisionFromQc,
  isStreetLevel,
  type AddressSuggestion,
} from '../geocoding'

describe('precisionFromQc — deterministic qc_geo → PrecisionLevel', () => {
  it.each([
    ['0', 'EXACT'], ['1', 'EXACT'], ['2', 'AREA'], ['3', 'AREA'],
    ['4', 'NONE'], ['5', 'NONE'], [undefined, 'NONE'], ['garbage', 'NONE'],
  ] as const)('qc_geo %s → %s', (qc, expected) => {
    expect(precisionFromQc(qc as string | undefined)).toBe(expected)
  })
})

describe('isStreetLevel', () => {
  it('true for a street suggestion without a house', () => {
    expect(isStreetLevel({ value: 'ул Ленина', data: { street_with_type: 'ул Ленина', fias_level: '3' } })).toBe(true)
  })
  it('false once a house is present', () => {
    expect(isStreetLevel({ value: 'ул Ленина, 5', data: { street_with_type: 'ул Ленина', house: '5' } })).toBe(false)
  })
  it('false for a flat-level suggestion even though street_with_type is present', () => {
    // fias_level '8' = flat — street_with_type must NOT be a peer of fias_level
    expect(isStreetLevel({ value: 'ул Ленина, 5, кв 3', data: { street_with_type: 'ул Ленина', fias_level: '8' } })).toBe(false)
  })
})

describe('DaData request params (locations_geo / boost / drill-down / radius)', () => {
  const originalFetch = global.fetch
  let lastBody: Record<string, unknown> = {}
  beforeEach(() => {
    lastBody = {}
    global.fetch = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      lastBody = JSON.parse((init?.body as string) ?? '{}')
      return new Response(JSON.stringify({ suggestions: [] }), { status: 200 })
    }) as typeof fetch
  })
  afterEach(() => { global.fetch = originalFetch })

  it('searchAddress forwards locations_geo + locations_boost', async () => {
    await searchAddress('Ленина', {
      locationsGeo: [{ lat: 55.7, lon: 37.6, radius_meters: 300 }],
      locationsBoost: [{ kladr_id: '77' }],
    })
    expect(lastBody.locations_geo).toEqual([{ lat: 55.7, lon: 37.6, radius_meters: 300 }])
    expect(lastBody.locations_boost).toEqual([{ kladr_id: '77' }])
  })

  it('searchHouses with street_fias_id scopes to the street at house→flat granularity', async () => {
    await searchHouses({ value: 'ул Ленина', data: { street_fias_id: 'abc-fias', street_with_type: 'ул Ленина', fias_level: '3' } })
    expect(lastBody.locations).toEqual([{ street_fias_id: 'abc-fias' }])
    expect(lastBody.from_bound).toEqual({ value: 'house' })
    expect(lastBody.to_bound).toEqual({ value: 'flat' })
    expect(lastBody.restrict_value).toBe(true)
  })

  it('searchHouses without fias falls back to a text drill-down (no silent no-op)', async () => {
    await searchHouses({ value: 'ул Ленина', unrestricted_value: 'г Москва, ул Ленина', data: { street_with_type: 'ул Ленина' } })
    expect(lastBody.query).toBe('г Москва, ул Ленина, ')
    expect(lastBody.from_bound).toEqual({ value: 'house' })
    expect(lastBody.locations).toBeUndefined()
  })

  it('reverseGeocode forwards radius_meters', async () => {
    abortPendingReverseGeocodes()
    await reverseGeocode({ lat: 55.71, lng: 37.61 }, { radiusMeters: 500 })
    expect(lastBody.radius_meters).toBe(500)
  })
})

describe('formatShortAddress — city-less, pretty address', () => {
  const sugg = (data: AddressSuggestion['data'], value = ''): AddressSuggestion => ({ value, data })

  it('drops the city and pretty-prints street + house', () => {
    expect(formatShortAddress(sugg({ street_with_type: 'ул Ленина', house: '5', house_type: 'д', city: 'Чебоксары' }), 'Чебоксары'))
      .toBe('ул. Ленина, д. 5')
  })

  it('street only when no house yet', () => {
    expect(formatShortAddress(sugg({ street_with_type: 'пр-кт Ленина', city: 'Чебоксары' }), 'Чебоксары'))
      .toBe('просп. Ленина')
  })

  it('falls back to area for district-level results', () => {
    expect(formatShortAddress(sugg({ area_with_type: 'Ленинский р-н', city: 'Чебоксары' }), 'Чебоксары'))
      .toBe('Ленинский р-н')
  })

  it('strips the city prefix off value when structured parts are absent', () => {
    expect(formatShortAddress(sugg({ city: 'Чебоксары' }, 'г Чебоксары, мкр Радужный'), 'Чебоксары'))
      .toBe('мкр Радужный')
  })
})

/**
 * Regression tests for the AbortController dedup + LRU cache on
 * `reverseGeocode`. The picker drags a pin over the map and fires
 * reverseGeocode on every drag frame; without dedup a single gesture
 * burns DaData quota and races to apply stale results.
 *
 * These tests mock `fetch` directly. `reverseInflight` is a module
 * singleton so we `abortPendingReverseGeocodes()` in afterEach to
 * reset between tests.
 */

describe('reverseGeocode dedup + abort', () => {
  const originalFetch = global.fetch

  beforeEach(() => {
    abortPendingReverseGeocodes()
  })

  afterEach(() => {
    global.fetch = originalFetch
    abortPendingReverseGeocodes()
  })

  /**
   * fetch stub that respects the AbortSignal — rejects with AbortError
   * when the caller (or the in-flight dedup) fires abort.
   */
  function signalAwareFetch(response: () => Response | Promise<Response>) {
    return vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      return new Promise<Response>((resolve, reject) => {
        const signal = init?.signal
        if (signal?.aborted) {
          reject(domAbortError())
          return
        }
        signal?.addEventListener('abort', () => reject(domAbortError()), { once: true })
        // Resolve on next microtask so callers who abort synchronously
        // after calling reverseGeocode win the race.
        queueMicrotask(async () => {
          try {
            resolve(await response())
          } catch (err) {
            reject(err)
          }
        })
      })
    })
  }

  function domAbortError() {
    return typeof DOMException !== 'undefined'
      ? new DOMException('aborted', 'AbortError')
      : Object.assign(new Error('aborted'), { name: 'AbortError' })
  }

  it('returns cached result on second call at same rounded key', async () => {
    let calls = 0
    global.fetch = signalAwareFetch(() => {
      calls += 1
      return new Response(
        JSON.stringify({ suggestions: [{ value: 'Москва, Тверская 7', data: {} }] }),
        { status: 200 },
      )
    })

    // Use a unique coord pair per test so the module-level cache (not
    // resettable from outside) doesn't leak prior results across tests.
    const p = { lat: 55.11001, lng: 37.22002 }
    const r1 = await reverseGeocode(p)
    expect(r1?.value).toBe('Москва, Тверская 7')
    expect(calls).toBe(1)

    const r2 = await reverseGeocode(p)
    expect(r2?.value).toBe('Москва, Тверская 7')
    expect(calls).toBe(1) // no new fetch
  })

  it('transient error (5xx) is NOT cached — the next call retries', async () => {
    let calls = 0
    global.fetch = signalAwareFetch(() => {
      calls += 1
      return new Response('', { status: 503 })
    })

    // Distinct rounded-to-4-decimals key; the shared reverseCache lives at
    // module scope and can't be cleared between tests.
    const p = { lat: 50.5005, lng: 30.3003 }
    expect(await reverseGeocode(p)).toBeNull()
    expect(calls).toBe(1)

    // A 503 must NOT be cached: the cache has no TTL, so a cached null would
    // stick until LRU eviction, leaving the point permanently "not found" even
    // after the service recovers. The second call therefore retries.
    expect(await reverseGeocode(p)).toBeNull()
    expect(calls).toBe(2)
  })

  it('definitive empty result (200, no suggestions) IS cached — no retry', async () => {
    let calls = 0
    global.fetch = signalAwareFetch(() => {
      calls += 1
      return new Response(JSON.stringify({ suggestions: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    })

    const p = { lat: 51.6006, lng: 31.4004 }
    expect(await reverseGeocode(p)).toBeNull()
    expect(calls).toBe(1)

    // A genuine "no address here" (200 OK, empty) is a real negative — cached,
    // so dragging over the same empty cell doesn't re-query every frame.
    expect(await reverseGeocode(p)).toBeNull()
    expect(calls).toBe(1)
  })

  it('aborted request does not throw and returns null', async () => {
    const controller = new AbortController()
    global.fetch = signalAwareFetch(
      () => new Response(JSON.stringify({ suggestions: [] }), { status: 200 }),
    )

    const promise = reverseGeocode(
      { lat: 55.99001, lng: 37.99001 },
      { signal: controller.signal },
    )
    controller.abort()
    const result = await promise
    expect(result).toBeNull()
  })

  it('abortPendingReverseGeocodes clears the in-flight registry', async () => {
    global.fetch = signalAwareFetch(
      // Queue a response but never let it fire — we'll abort before
      // microtask runs. queueMicrotask in signalAwareFetch awaits this
      // response promise, so a Promise that never resolves will block
      // until abort rejects its signal listener.
      () => new Promise<Response>(() => { /* intentionally never */ }),
    )

    const p1 = reverseGeocode({ lat: 55.88001, lng: 37.88001 })
    const p2 = reverseGeocode({ lat: 55.88002, lng: 37.88002 })
    abortPendingReverseGeocodes()
    await expect(p1).resolves.toBeNull()
    await expect(p2).resolves.toBeNull()
  })
})

describe('landmarkFromSuggestion', () => {
  it('prefers nearest metro with distance', () => {
    const s: AddressSuggestion = {
      value: 'x',
      data: {
        metro: [{ name: 'Тверская', line: '2', distance: 0.2 }],
      },
    }
    expect(landmarkFromSuggestion(s)).toBe('Рядом с метро Тверская (0.2 км)')
  })

  it('drops distance when absent', () => {
    const s: AddressSuggestion = {
      value: 'x',
      data: { metro: [{ name: 'Тверская' }] },
    }
    expect(landmarkFromSuggestion(s)).toBe('Рядом с метро Тверская')
  })

  it('falls back to settlement or city when no metro', () => {
    expect(
      landmarkFromSuggestion({
        value: 'x',
        data: { city: 'Москва', settlement: undefined },
      }),
    ).toBe('Москва')
    expect(
      landmarkFromSuggestion({
        value: 'x',
        data: { settlement: 'Зеленоград', city: 'Москва' },
      }),
    ).toBe('Зеленоград')
  })

  it('returns undefined for empty data', () => {
    expect(landmarkFromSuggestion(null)).toBeUndefined()
    expect(landmarkFromSuggestion({ value: 'x' })).toBeUndefined()
  })
})

describe('isHighConfidence', () => {
  it('true for qc_geo 0 and 1', () => {
    expect(isHighConfidence({ value: 'x', data: { qc_geo: '0' } })).toBe(true)
    expect(isHighConfidence({ value: 'x', data: { qc_geo: '1' } })).toBe(true)
  })

  it('false for qc_geo 2 and 3 and missing', () => {
    expect(isHighConfidence({ value: 'x', data: { qc_geo: '2' } })).toBe(false)
    expect(isHighConfidence({ value: 'x', data: { qc_geo: '3' } })).toBe(false)
    expect(isHighConfidence({ value: 'x', data: {} })).toBe(false)
    expect(isHighConfidence(null)).toBe(false)
  })
})
