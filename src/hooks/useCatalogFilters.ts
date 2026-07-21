import { useState, useCallback, useRef } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { useDebounce } from '@/hooks/useDebounce'
import { track } from '@/lib/analytics'
import { parseCategoryParam } from '@/lib/categories'
import { resolveCityName } from '@/stores/city'
import type { MasterFilters } from '@/hooks/useMasters'
import type { MasterSort, ServiceCategory, MasterProfileSummary } from '@/types/api'

/* ── URL -> Filter sync ─────────────────────────────────────────── */

export const TIME_OF_DAY_TOKENS = ['morning', 'afternoon', 'evening'] as const
export type TimeOfDayToken = (typeof TIME_OF_DAY_TOKENS)[number]

/** Parse the `tod` csv param into a deduped, ordered list of valid tokens. */
export function parseTimesOfDay(raw: string | null): TimeOfDayToken[] {
  if (!raw) return []
  const set = new Set(raw.split(',').map((t) => t.trim().toLowerCase()))
  return TIME_OF_DAY_TOKENS.filter((t) => set.has(t))
}

export function parseFiltersFromParams(params: URLSearchParams): {
  sort: MasterSort; category?: ServiceCategory; specialization?: string; priceMin?: number; priceMax?: number
  minRating?: number; availableToday?: boolean
  latitude?: number; longitude?: number; radiusKm?: number
  metro?: string; district?: string
  availableDate?: string; timesOfDay: TimeOfDayToken[]; tiered: boolean
} {
  return {
    sort: (params.get('sort') as MasterSort) || 'DEFAULT',
    // Валидация + легаси-алиасы v1 (HAIR → HAIRCUTS): blind-cast отправил бы
    // несуществующее enum-значение на бэкенд → 400 после гидрации.
    category: parseCategoryParam(params.get('category')),
    // Явный opt-in ярусной выдачи — ставят только диплинки чипов главной.
    tiered: params.get('tiered') === 'true',
    specialization: params.get('specialization') || undefined,
    priceMin: params.get('priceMin') ? Number(params.get('priceMin')) : undefined,
    priceMax: params.get('priceMax') ? Number(params.get('priceMax')) : undefined,
    minRating: params.get('minRating') ? Number(params.get('minRating')) : undefined,
    availableToday: params.get('availableToday') === 'true' || undefined,
    latitude: params.get('latitude') ? Number(params.get('latitude')) : undefined,
    longitude: params.get('longitude') ? Number(params.get('longitude')) : undefined,
    radiusKm: params.get('radiusKm') ? Number(params.get('radiusKm')) : undefined,
    metro: params.get('metro') || undefined,
    district: params.get('district') || undefined,
    availableDate: params.get('date') || undefined,
    timesOfDay: parseTimesOfDay(params.get('tod')),
  }
}

function countActiveFilters(f: ReturnType<typeof parseFiltersFromParams>): number {
  let n = 0
  if (f.sort && f.sort !== 'DEFAULT') n++
  if (f.category) n++
  if (f.specialization) n++
  if (f.priceMin != null) n++
  if (f.priceMax != null) n++
  if (f.minRating != null) n++
  if (f.availableToday) n++
  if (f.latitude != null) n++
  if (f.metro) n++
  if (f.district) n++
  if (f.availableDate) n++
  if (f.timesOfDay.length > 0) n++
  return n
}

/* ── Hook ────────────────────────────────────────────────────────── */

export interface UseCatalogFiltersOptions {
  /**
   * City to use when the URL carries no `?city=` param (typically the
   * geo/cookie-derived store city). When `?city=` IS present it is the source
   * of truth and overrides this fallback — see {@link useCatalogFilters}.
   */
  fallbackCityName: string
  /**
   * Category the SURFACE itself is about, when it is not in the URL — the SEO
   * landings carry it in the PATH (`/categories/manicure`, `/moscow/manicure`),
   * not as `?category=`. Without this the landing's own client query dropped
   * the category entirely: the page promised «Маникюр» and then fetched (and
   * showed) every master in the catalog. `?category=` still wins when present,
   * so switching a chip works exactly as before.
   */
  fallbackCategory?: ServiceCategory
}

export function useCatalogFilters({ fallbackCityName, fallbackCategory }: UseCatalogFiltersOptions) {
  const searchParams = useSearchParams()
  const router = useRouter()

  // City: URL is the source of truth so a catalog link is shareable and SSR
  // and client agree. `?city=` carries a slug/id; resolve it to the backend
  // city NAME. Fall back to the store-derived city only when absent.
  const urlCity = searchParams.get('city')
  const cityName = (urlCity && resolveCityName(urlCity)) || fallbackCityName

  const urlQuery = searchParams.get('q') ?? ''
  const [query, setQuery] = useState(urlQuery)

  // Adopt the `q` param when it changes from OUTSIDE this hook — e.g. the
  // global TopBar search pushing `/masters?q=…` while the catalog is already
  // mounted (same-route nav, no remount), or browser back/forward. This is
  // React's "adjust state while rendering" pattern (https://react.dev/learn/
  // you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes):
  // we track the last URL value seen rather than comparing against `query`,
  // because in-page typing updates `query` before the URL catches up via
  // handleSearch — comparing against `query` would clobber what the user types.
  const [lastUrlQuery, setLastUrlQuery] = useState(urlQuery)
  if (urlQuery !== lastUrlQuery) {
    setLastUrlQuery(urlQuery)
    setQuery(urlQuery)
  }

  const debouncedQuery = useDebounce(query.trim(), 300)

  /* ── URL -> filters ── */
  const parsed = parseFiltersFromParams(searchParams)
  const urlFilters = { ...parsed, category: parsed.category ?? fallbackCategory }
  const nearbyActive = urlFilters.latitude != null && urlFilters.longitude != null
  const activeFilterCount = countActiveFilters(urlFilters)

  const masterFilters: MasterFilters = {
    city: cityName,
    q: debouncedQuery || undefined,
    sort: urlFilters.sort,
    category: urlFilters.category,
    // Ярусный режим живёт ровно пока запрос совпадает с тем, что принёс
    // диплинк чипа: первое же редактирование текста выключает его, и
    // q+category уходят на бэкенд строгим AND (поиск внутри категории).
    tiered: urlFilters.tiered && !!urlFilters.category && debouncedQuery === urlQuery.trim() || undefined,
    specialization: urlFilters.specialization,
    priceMin: urlFilters.priceMin,
    priceMax: urlFilters.priceMax,
    minRating: urlFilters.minRating,
    availableToday: urlFilters.availableToday,
    latitude: urlFilters.latitude,
    longitude: urlFilters.longitude,
    radiusKm: urlFilters.radiusKm,
    metro: urlFilters.metro,
    district: urlFilters.district,
    availableDate: urlFilters.availableDate,
    timesOfDay: urlFilters.timesOfDay.length ? urlFilters.timesOfDay : undefined,
  }

  /* ── URL update utility ── */
  const updateUrl = useCallback((updates: Record<string, string | undefined>) => {
    const params = new URLSearchParams(searchParams.toString())
    for (const [key, value] of Object.entries(updates)) {
      if (value == null || value === '' || value === 'DEFAULT' || value === 'false') {
        params.delete(key)
      } else {
        params.set(key, value)
      }
    }
    const qs = params.toString()
    router.replace(qs ? `?${qs}` : '?', { scroll: false })
  }, [searchParams, router])

  /* ── Handlers ── */

  const handleSearch = useCallback(() => {
    // Ручной сабмит поиска выходит из ярусного режима диплинка (tiered) —
    // дальше работает обычная строгая фильтрация.
    updateUrl({ q: query.trim() || undefined, tiered: undefined })
  }, [query, updateUrl])

  /** Change the catalog city — writes the slug to the URL (the source of truth).
   *  Also clears metro/district: they're city-specific landmark names (Moscow
   *  today) and would otherwise silently constrain results in a city that has no
   *  such landmark, with the selector hidden. */
  const handleCityChange = useCallback((citySlug: string) => {
    updateUrl({ city: citySlug || undefined, metro: undefined, district: undefined })
  }, [updateUrl])

  /**
   * Set/clear the availability date (YYYY-MM-DD, the `date` param). Clearing it
   * also drops the time-of-day windows and any EARLIEST_AVAILABLE sort, which
   * are only meaningful with a date.
   */
  const handleDateChange = useCallback((date: string | undefined) => {
    if (date) {
      updateUrl({ date })
    } else {
      updateUrl({ date: undefined, tod: undefined, sort: urlFilters.sort === 'EARLIEST_AVAILABLE' ? undefined : urlFilters.sort })
    }
  }, [updateUrl, urlFilters.sort])

  /** Toggle the set of time-of-day windows (csv `tod` param). No-op without a date. */
  const handleTimesOfDayChange = useCallback((tods: string[]) => {
    const ordered = TIME_OF_DAY_TOKENS.filter((t) => tods.includes(t))
    updateUrl({ tod: ordered.length ? ordered.join(',') : undefined })
  }, [updateUrl])

  // Picking a category MANUALLY clears any overlapping free-text `q` — a tap
  // is a "browse this category" intent, so the leftover text search is dropped.
  // NB: arriving via URL with ?category= + ?q= + ?tiered=true (home
  // popular-service chips) deliberately keeps both — backend then returns the
  // tiered (avito-style) list with matchTier per item. Any manual interaction
  // exits tiered mode.
  const handleCategoryChange = useCallback((cat: ServiceCategory | undefined) => {
    // Always clear specialization: its options are scoped per-category, so a
    // specialization from the previous category would otherwise persist in the
    // URL, be forwarded to the backend (→ empty results), and be invisible in
    // the new category's chip list.
    if (cat) {
      setQuery('')
      updateUrl({ category: cat, q: undefined, tiered: undefined, specialization: undefined })
    } else {
      updateUrl({ category: undefined, tiered: undefined, specialization: undefined })
    }
  }, [updateUrl])

  const handleFilterChange = useCallback((partial: Partial<MasterFilters>) => {
    const updates: Record<string, string | undefined> = {}
    if ('sort' in partial) updates.sort = partial.sort
    if ('specialization' in partial) updates.specialization = partial.specialization
    if ('category' in partial) {
      updates.category = partial.category
      updates.tiered = undefined
      // Same rationale as handleCategoryChange — a category from the filter
      // sheet also drops the overlapping free-text search, and clears any
      // now-invalid specialization (unless one was explicitly sent in the same
      // change).
      if (!('specialization' in partial)) updates.specialization = undefined
      if (partial.category) { setQuery(''); updates.q = undefined }
    }
    if ('priceMin' in partial) updates.priceMin = partial.priceMin?.toString()
    if ('priceMax' in partial) updates.priceMax = partial.priceMax?.toString()
    if ('minRating' in partial) updates.minRating = partial.minRating?.toString()
    if ('availableToday' in partial) updates.availableToday = partial.availableToday ? 'true' : undefined
    if ('latitude' in partial) updates.latitude = partial.latitude?.toString()
    if ('longitude' in partial) updates.longitude = partial.longitude?.toString()
    if ('radiusKm' in partial) updates.radiusKm = partial.radiusKm?.toString()
    updateUrl(updates)
  }, [updateUrl])

  // Reset clears search + all filter chips but KEEPS the city — the city is the
  // catalog locale, not a filter, and is the URL source of truth. Wiping it
  // would drop `?city=` and make the address bar / shareable link city-less.
  const handleFilterReset = useCallback(() => {
    setQuery('')
    const citySlug = searchParams.get('city')
    router.replace(citySlug ? `?city=${encodeURIComponent(citySlug)}` : '?', { scroll: false })
  }, [router, searchParams])

  /* ── Search analytics ── */
  const lastSearchKeyRef = useRef('')
  function trackSearch(masters: MasterProfileSummary[] | undefined) {
    if (!masters || !debouncedQuery) return
    const key = `${debouncedQuery}:${masters.length}`
    if (key === lastSearchKeyRef.current) return
    lastSearchKeyRef.current = key
    if (masters.length === 0) {
      track('search_no_results', { query: debouncedQuery })
    } else if (masterFilters.tiered) {
      // В ярусном режиме город не фильтр, а ранг: resultCount включает tier-3
      // из других городов. sameCityCount сохраняет per-city сигнал, а
      // search_no_local_results — индикатор дефицита предложения в городе,
      // который city-relaxation иначе бы проглотила.
      const sameCityCount = masters.filter((m) => (m.matchTier ?? 1) < 3).length
      track('search_performed', { query: debouncedQuery, resultCount: masters.length, city: cityName, tiered: true, sameCityCount })
      if (sameCityCount === 0) {
        track('search_no_local_results', { query: debouncedQuery, city: cityName })
      }
    } else {
      track('search_performed', { query: debouncedQuery, resultCount: masters.length, city: cityName })
    }
  }

  const handleSearchResultClick = useCallback((masterId: string, position: number) => {
    track('search_result_clicked', { masterId, position, query: debouncedQuery || '' })
  }, [debouncedQuery])

  const hasActiveFilters = activeFilterCount > 0 || !!debouncedQuery

  return {
    query,
    setQuery,
    debouncedQuery,
    cityName,
    urlCity,
    urlFilters,
    nearbyActive,
    activeFilterCount,
    masterFilters,
    updateUrl,
    handleSearch,
    handleCityChange,
    handleDateChange,
    handleTimesOfDayChange,
    handleCategoryChange,
    handleFilterChange,
    handleFilterReset,
    trackSearch,
    handleSearchResultClick,
    hasActiveFilters,
  }
}
