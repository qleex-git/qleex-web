import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  reverseGeocode,
  abortPendingReverseGeocodes,
  landmarkFromSuggestion,
  isHighConfidence,
  formatShortAddress,
  type AddressSuggestion,
} from '../geocoding'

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

  it('cached negative result prevents retry on the same rounded key', async () => {
    let calls = 0
    global.fetch = signalAwareFetch(() => {
      calls += 1
      return new Response('', { status: 503 })
    })

    // Distinct rounded-to-4-decimals key from prior test; the shared
    // reverseCache lives at module scope and can't be cleared.
    const p = { lat: 55.12345, lng: 37.45678 }
    const r1 = await reverseGeocode(p)
    expect(r1).toBeNull()
    expect(calls).toBe(1)

    const r2 = await reverseGeocode(p)
    expect(r2).toBeNull()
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
