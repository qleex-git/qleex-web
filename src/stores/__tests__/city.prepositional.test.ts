import { describe, expect, it } from 'vitest'

import {
  CITY_PREPOSITIONAL,
  FALLBACK_CITIES,
  cityPrepositional,
  resolveCityPrepositional,
  type City,
} from '@/stores/city'

/**
 * Grammar guard for the prepositional-case (предложный падеж) form.
 *
 * Every user- and crawler-visible string of the shape «… в {город}» must read
 * «в Москве», not «в Москва». The backend is the source of truth
 * (`CityDto.namePrepositional`, from `CityPrepositionalNames` in
 * `Qleex/src/main/kotlin/com/qleex/common/config/CityRegistry.kt`);
 * `CITY_PREPOSITIONAL` here is the SSR/offline mirror for the bootstrap list
 * and MUST stay in lockstep with it — same rule as the geonameId drift guard.
 */

/** Cities whose name genuinely does not decline — mirrors the backend test. */
const INDECLINABLE = new Set(['sochi', 'tolyatti'])

describe('city prepositional case', () => {
  it('has a prepositional form for every FALLBACK_CITIES entry', () => {
    const missing = FALLBACK_CITIES.filter((c) => !CITY_PREPOSITIONAL[c.id]).map(
      (c) => `${c.id} (${c.name})`,
    )
    expect(
      missing,
      `FALLBACK_CITIES entries with no prepositional form — their landing pages ` +
        `would render «в ${'{'}именительный${'}'}»: ${JSON.stringify(missing)}`,
    ).toEqual([])
  })

  it('has no prepositional entries for unknown city ids', () => {
    const known = new Set(FALLBACK_CITIES.map((c) => c.id))
    const orphans = Object.keys(CITY_PREPOSITIONAL).filter((id) => !known.has(id))
    expect(orphans, `orphan prepositional ids: ${JSON.stringify(orphans)}`).toEqual([])
  })

  it('actually declines every declinable city', () => {
    const undeclined = FALLBACK_CITIES.filter(
      (c) => !INDECLINABLE.has(c.id) && CITY_PREPOSITIONAL[c.id] === c.name,
    ).map((c) => c.id)
    expect(
      undeclined,
      `prepositional form equals the nominative for: ${JSON.stringify(undeclined)}`,
    ).toEqual([])
  })

  it('keeps indeclinable cities unchanged', () => {
    for (const id of INDECLINABLE) {
      const city = FALLBACK_CITIES.find((c) => c.id === id)
      expect(city, `unknown indeclinable id ${id}`).toBeDefined()
      expect(CITY_PREPOSITIONAL[id]).toBe(city?.name)
    }
  })

  it('covers each declension pattern correctly', () => {
    expect(CITY_PREPOSITIONAL['moscow']).toBe('Москве')
    expect(CITY_PREPOSITIONAL['spb']).toBe('Санкт-Петербурге')
    expect(CITY_PREPOSITIONAL['nizhny-novgorod']).toBe('Нижнем Новгороде')
    expect(CITY_PREPOSITIONAL['rostov']).toBe('Ростове-на-Дону')
    expect(CITY_PREPOSITIONAL['ekaterinburg']).toBe('Екатеринбурге')
    expect(CITY_PREPOSITIONAL['perm']).toBe('Перми')
    expect(CITY_PREPOSITIONAL['tver']).toBe('Твери')
    expect(CITY_PREPOSITIONAL['orel']).toBe('Орле')
    expect(CITY_PREPOSITIONAL['cheboksary']).toBe('Чебоксарах')
    expect(CITY_PREPOSITIONAL['petropavlovsk']).toBe('Петропавловске-Камчатском')
  })

  describe('cityPrepositional()', () => {
    it('prefers the backend-supplied field over the local mirror', () => {
      const city: City = {
        id: 'moscow',
        name: 'Москва',
        namePrepositional: 'Москве-из-API',
        slug: 'moscow',
        timezone: 'Europe/Moscow',
      }
      expect(cityPrepositional(city)).toBe('Москве-из-API')
    })

    it('falls back to the local mirror when the payload predates the field', () => {
      const city: City = {
        id: 'moscow',
        name: 'Москва',
        slug: 'moscow',
        timezone: 'Europe/Moscow',
      }
      expect(cityPrepositional(city)).toBe('Москве')
    })

    it('falls back to the nominative for an unmapped city — never blank', () => {
      const city: City = {
        id: 'uryupinsk',
        name: 'Урюпинск',
        slug: 'uryupinsk',
        timezone: 'Europe/Moscow',
      }
      expect(cityPrepositional(city)).toBe('Урюпинск')
    })

    it('ignores an empty backend field rather than rendering nothing', () => {
      const city: City = {
        id: 'moscow',
        name: 'Москва',
        namePrepositional: '',
        slug: 'moscow',
        timezone: 'Europe/Moscow',
      }
      expect(cityPrepositional(city)).toBe('Москве')
    })
  })

  describe('resolveCityPrepositional()', () => {
    it('resolves id, slug and display name alike', () => {
      expect(resolveCityPrepositional('moscow')).toBe('Москве')
      expect(resolveCityPrepositional('rostov-na-donu')).toBe('Ростове-на-Дону')
      expect(resolveCityPrepositional('Нижний Новгород')).toBe('Нижнем Новгороде')
    })

    it('returns the token verbatim for an unknown city', () => {
      expect(resolveCityPrepositional('Урюпинск')).toBe('Урюпинск')
    })

    it('returns undefined for an absent token', () => {
      expect(resolveCityPrepositional(undefined)).toBeUndefined()
      expect(resolveCityPrepositional(null)).toBeUndefined()
      expect(resolveCityPrepositional('')).toBeUndefined()
    })
  })
})
