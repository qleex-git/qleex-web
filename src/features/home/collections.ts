import type { MasterFilters } from '@/hooks/useMasters'
import type { CollectionData, CollectionFilter } from '@/features/home/types'

/**
 * «Подборки» — curated SAVED SEARCHES over the public catalog.
 *
 * Each entry compiles down to `/masters?…` query params that
 * `parseFiltersFromParams` (see `useCatalogFilters`) already understands, so a
 * tap lands on a real, filtered, shareable catalog URL. No new backend endpoint
 * is involved and no counts are claimed anywhere in the UI.
 *
 * Axis choice — deliberately NOT category, because the category rail directly
 * above (`CategoriesSection`) already covers the whole taxonomy; a collection
 * that only re-states `?category=` would be a duplicate entry point. These four
 * are the intent axes the rail cannot express:
 *
 *   1. «Свободно сегодня»  — `availableToday=true`: the impulse-booking intent
 *      Qleex is built around (instant booking), and the one filter a visitor
 *      would otherwise have to open the filter sheet to reach.
 *   2. «Высокий рейтинг»   — `minRating=4.5&sort=RATING`: trust-first browsing.
 *   3. «Доступная цена»    — `priceMax=2000&sort=DEFAULT`: budget-first browsing;
 *      2000 ₽ is the catalog's own ₽ unit, matching the price filter.
 *   4. «Выбор клиентов»    — `sort=POPULAR`: booking-volume ordering the backend
 *      already computes.
 *
 * A collection that CAN come back empty is probed against the visitor's city
 * before it renders (see `CollectionsSection`) — an empty one is hidden rather
 * than shipped as a link into an empty catalog. See {@link collectionNarrowsSupply}
 * for why «Выбор клиентов» is deliberately NOT probed.
 */
export const HOME_COLLECTIONS: readonly CollectionData[] = [
  {
    id: 'available-today',
    title: 'Свободно сегодня',
    desc: 'Мастера, у которых есть окно на сегодня',
    filter: { availableToday: true },
    gradient: 'var(--gradient-showcase-1)',
  },
  {
    id: 'high-rating',
    title: 'Высокий рейтинг',
    desc: 'Оценка 4.5 и выше по реальным отзывам',
    filter: { minRating: 4.5, sort: 'RATING' },
    gradient: 'var(--gradient-showcase-2)',
  },
  {
    id: 'affordable',
    title: 'Доступная цена',
    desc: 'Услуги до 2000 ₽',
    filter: { priceMax: 2000 },
    gradient: 'var(--gradient-showcase-3)',
  },
  {
    id: 'popular',
    title: 'Выбор клиентов',
    desc: 'Мастера, которых чаще всего выбирают',
    filter: { sort: 'POPULAR' },
    gradient: 'var(--gradient-showcase-4)',
  },
] as const

/**
 * Does this saved search apply a PREDICATE (something that can return zero rows),
 * as opposed to merely re-ordering the same rows?
 *
 * This is the whole reason «Выбор клиентов» costs no network request. `sort=POPULAR`
 * is an ORDER BY: `|σ(city)| > 0 ⟹ |σ(city) ORDER BY popularity| > 0`. Its supply is
 * therefore implied by ANY narrowing collection coming back non-empty, and it is never
 * probed on its own. `city` is excluded from the predicate set too — it is the frame
 * every collection shares, not a per-collection narrowing.
 */
export function collectionNarrowsSupply(f: CollectionFilter): boolean {
  return (
    f.category != null ||
    f.q != null ||
    f.minRating != null ||
    f.priceMax != null ||
    f.availableToday === true
  )
}

/**
 * Catalog deep link for a collection. `citySlug` is the canonical URL token
 * (the catalog and the TopBar both write slugs, never names).
 */
export function collectionHref(collection: CollectionData, citySlug?: string): string {
  const f = collection.filter
  const params = new URLSearchParams()
  if (citySlug) params.set('city', citySlug)
  if (f.category) params.set('category', f.category)
  if (f.q) params.set('q', f.q)
  // 'DEFAULT' is the catalog's implicit sort — writing it would only add noise.
  if (f.sort && f.sort !== 'DEFAULT') params.set('sort', f.sort)
  if (f.minRating != null) params.set('minRating', String(f.minRating))
  if (f.priceMax != null) params.set('priceMax', String(f.priceMax))
  if (f.availableToday) params.set('availableToday', 'true')
  const qs = params.toString()
  return qs ? `/masters?${qs}` : '/masters'
}

/**
 * The same saved search expressed as catalog list filters, for the supply probe.
 * NOTE the asymmetry with {@link collectionHref}: the LIST api takes the city
 * NAME (`?city=Москва`), the URL takes the slug — same split as
 * `useCatalogFilters` (`resolveCityName`) and `NewMastersSection`.
 */
export function collectionMasterFilters(collection: CollectionData, cityName?: string): MasterFilters {
  const f = collection.filter
  return {
    city: cityName,
    category: f.category,
    q: f.q,
    sort: f.sort,
    minRating: f.minRating,
    priceMax: f.priceMax,
    availableToday: f.availableToday,
  }
}
