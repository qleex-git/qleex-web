import { describe, it, expect, beforeEach } from 'vitest'
import { useCityStore, resolveRecentCities, FALLBACK_CITIES, MAX_RECENT_CITIES } from '../city'

const cityById = (id: string) => FALLBACK_CITIES.find((c) => c.id === id)!

describe('useCityStore — recentCityIds', () => {
  beforeEach(() => {
    useCityStore.setState({ selectedCity: cityById('ekaterinburg'), recentCityIds: [] })
  })

  it('setCity prepends the picked city id (most-recent-first)', () => {
    useCityStore.getState().setCity(cityById('moscow'))
    useCityStore.getState().setCity(cityById('spb'))
    expect(useCityStore.getState().recentCityIds).toEqual(['spb', 'moscow'])
  })

  it('setCity dedupes an already-present id and moves it to the front', () => {
    useCityStore.getState().setCity(cityById('moscow'))
    useCityStore.getState().setCity(cityById('spb'))
    useCityStore.getState().setCity(cityById('moscow'))
    expect(useCityStore.getState().recentCityIds).toEqual(['moscow', 'spb'])
  })

  it('setCity caps recentCityIds at MAX_RECENT_CITIES', () => {
    const ids = ['moscow', 'spb', 'kazan', 'ufa', 'omsk', 'perm', 'samara']
    for (const id of ids) useCityStore.getState().setCity(cityById(id))
    const recent = useCityStore.getState().recentCityIds
    expect(recent).toHaveLength(MAX_RECENT_CITIES)
    // Most-recent-first: the last 5 picks, reversed.
    expect(recent).toEqual(['samara', 'perm', 'omsk', 'ufa', 'kazan'])
  })
})

describe('resolveRecentCities', () => {
  it('maps known ids to City objects, preserving order', () => {
    const resolved = resolveRecentCities(['spb', 'moscow'])
    expect(resolved.map((c) => c.id)).toEqual(['spb', 'moscow'])
    expect(resolved[0]?.name).toBe('Санкт-Петербург')
  })

  it('skips unknown ids', () => {
    const resolved = resolveRecentCities(['moscow', 'atlantis', 'spb'])
    expect(resolved.map((c) => c.id)).toEqual(['moscow', 'spb'])
  })

  it('returns [] for an empty list', () => {
    expect(resolveRecentCities([])).toEqual([])
  })
})

describe('persist migrate — v2 → v3', () => {
  const migrate = useCityStore.persist.getOptions().migrate!

  it('initializes recentCityIds to [] for a v2 payload without the field', () => {
    const v2 = {
      selectedCity: cityById('moscow'),
      isInferred: false,
    }
    const migrated = migrate(v2, 2) as { recentCityIds: string[]; selectedCity: { id: string } }
    expect(migrated.recentCityIds).toEqual([])
    expect(migrated.selectedCity.id).toBe('moscow')
  })

  it('preserves a valid string[] recentCityIds and caps it', () => {
    const payload = {
      selectedCity: cityById('moscow'),
      isInferred: false,
      recentCityIds: ['spb', 'kazan', 'ufa', 'omsk', 'perm', 'samara'],
    }
    const migrated = migrate(payload, 3) as { recentCityIds: string[] }
    expect(migrated.recentCityIds).toHaveLength(MAX_RECENT_CITIES)
    expect(migrated.recentCityIds).toEqual(['spb', 'kazan', 'ufa', 'omsk', 'perm'])
  })

  it('drops non-string entries from a hostile recentCityIds payload', () => {
    const payload = {
      selectedCity: cityById('moscow'),
      isInferred: false,
      recentCityIds: ['spb', 42, null, { evil: true }, 'kazan'],
    }
    const migrated = migrate(payload, 3) as { recentCityIds: string[] }
    expect(migrated.recentCityIds).toEqual(['spb', 'kazan'])
  })

  it('yields [] when recentCityIds is not an array', () => {
    const payload = {
      selectedCity: cityById('moscow'),
      isInferred: false,
      recentCityIds: 'not-an-array',
    }
    const migrated = migrate(payload, 3) as { recentCityIds: string[] }
    expect(migrated.recentCityIds).toEqual([])
  })

  it('falls back to default city but still yields recentCityIds for a broken selectedCity', () => {
    const payload = {
      selectedCity: { id: 'moscow' }, // missing required fields
      recentCityIds: ['spb'],
    }
    const migrated = migrate(payload, 3) as { recentCityIds: string[]; selectedCity: { id: string } }
    expect(migrated.recentCityIds).toEqual(['spb'])
    expect(migrated.selectedCity.id).toBe('moscow') // DEFAULT_CITY
  })
})
