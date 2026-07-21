import { describe, it, expect } from 'vitest'
import {
  HOME_COLLECTIONS,
  collectionHref,
  collectionMasterFilters,
  collectionNarrowsSupply,
} from '../collections'
import { parseFiltersFromParams } from '@/hooks/useCatalogFilters'
import type { CollectionData } from '@/features/home/types'

const stub = (filter: CollectionData['filter']): CollectionData => ({
  id: 'stub', title: 'T', desc: 'D', gradient: 'g', filter,
})

describe('HOME_COLLECTIONS', () => {
  it('defines 3-4 curated collections with unique titles', () => {
    expect(HOME_COLLECTIONS.length).toBeGreaterThanOrEqual(3)
    expect(HOME_COLLECTIONS.length).toBeLessThanOrEqual(4)
    const titles = HOME_COLLECTIONS.map((c) => c.title)
    expect(new Set(titles).size).toBe(titles.length)
  })

  it('every collection carries at least one real catalog constraint', () => {
    for (const c of HOME_COLLECTIONS) {
      const f = c.filter
      const constrained =
        f.category != null || f.q != null || f.minRating != null ||
        f.priceMax != null || f.availableToday === true ||
        (f.sort != null && f.sort !== 'DEFAULT')
      expect(constrained, `${c.title} has no constraint`).toBe(true)
    }
  })
})

/**
 * The load-bearing property of a collection: it is a DEEP LINK, so every param
 * `collectionHref` writes must survive `parseFiltersFromParams` — the catalog's
 * only reader of the URL. A silent drop here ships a card that lands on an
 * unfiltered catalog and lies about what it promised.
 */
describe('HOME_COLLECTIONS round-trip through parseFiltersFromParams', () => {
  it.each(HOME_COLLECTIONS.map((c) => [c.id, c] as const))(
    '%s round-trips every filter param',
    (_id, collection) => {
      const href = collectionHref(collection, 'moscow')
      const parsed = parseFiltersFromParams(new URLSearchParams(href.split('?')[1] ?? ''))
      const f = collection.filter

      // `sort` is the one field with an implicit value: the catalog reads a
      // missing `?sort=` as DEFAULT, and collectionHref deliberately omits it.
      expect(parsed.sort).toBe(f.sort ?? 'DEFAULT')
      expect(parsed.category).toBe(f.category)
      expect(parsed.minRating).toBe(f.minRating)
      expect(parsed.priceMax).toBe(f.priceMax)
      expect(parsed.availableToday).toBe(f.availableToday)
    },
  )

  it('carries `q` on the param the catalog reads it from (NOT parseFiltersFromParams)', () => {
    // `q` is the one collection field parseFiltersFromParams does not return —
    // useCatalogFilters reads `searchParams.get('q')` directly into its search box.
    // Pin the param name so a future q-based collection cannot silently no-op.
    const href = collectionHref(stub({ q: 'барбер' }), 'moscow')
    expect(new URLSearchParams(href.split('?')[1]!).get('q')).toBe('барбер')
  })

  it('has stable unique ids', () => {
    const ids = HOME_COLLECTIONS.map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('collectionNarrowsSupply', () => {
  it('is false for a sort-only collection — sorting cannot empty a result set', () => {
    expect(collectionNarrowsSupply({ sort: 'POPULAR' })).toBe(false)
    expect(collectionNarrowsSupply({})).toBe(false)
    expect(collectionNarrowsSupply({ sort: 'DEFAULT' })).toBe(false)
  })

  it('is true for every predicate that can return zero rows', () => {
    expect(collectionNarrowsSupply({ minRating: 4.5 })).toBe(true)
    expect(collectionNarrowsSupply({ priceMax: 2000 })).toBe(true)
    expect(collectionNarrowsSupply({ availableToday: true })).toBe(true)
    expect(collectionNarrowsSupply({ q: 'маникюр' })).toBe(true)
    expect(collectionNarrowsSupply({ category: 'HAIRCUTS' })).toBe(true)
  })

  it('exactly one shipped collection is sort-only (the rest must be probed)', () => {
    const sortOnly = HOME_COLLECTIONS.filter((c) => !collectionNarrowsSupply(c.filter))
    expect(sortOnly).toHaveLength(1)
  })
})

describe('collectionHref', () => {
  it('compiles the saved search into catalog query params the catalog parses', () => {
    const href = collectionHref(
      stub({ category: 'MANICURE', sort: 'RATING', minRating: 4.5, priceMax: 2000, availableToday: true }),
      'moscow',
    )
    expect(href.startsWith('/masters?')).toBe(true)
    const params = new URLSearchParams(href.split('?')[1])
    expect(params.get('city')).toBe('moscow')
    expect(params.get('category')).toBe('MANICURE')
    expect(params.get('sort')).toBe('RATING')
    expect(params.get('minRating')).toBe('4.5')
    expect(params.get('priceMax')).toBe('2000')
    expect(params.get('availableToday')).toBe('true')
  })

  it('omits DEFAULT sort, falsy availableToday and a missing city', () => {
    const href = collectionHref(stub({ sort: 'DEFAULT', availableToday: false }))
    const params = new URLSearchParams(href.split('?')[1] ?? '')
    expect(params.get('sort')).toBeNull()
    expect(params.get('availableToday')).toBeNull()
    expect(params.get('city')).toBeNull()
  })
})

describe('collectionMasterFilters', () => {
  it('mirrors the href params onto the catalog list filters (city by NAME)', () => {
    const f = collectionMasterFilters(
      stub({ category: 'BROWS', sort: 'POPULAR', minRating: 4.5 }),
      'Москва',
    )
    expect(f).toMatchObject({ city: 'Москва', category: 'BROWS', sort: 'POPULAR', minRating: 4.5 })
  })
})
