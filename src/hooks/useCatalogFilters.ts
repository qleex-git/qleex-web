import { useState, useCallback, useRef } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { useDebounce } from '@/hooks/useDebounce'
import { track } from '@/lib/analytics'
import type { MasterFilters } from '@/hooks/useMasters'
import type { MasterSort, ServiceCategory, MasterProfileSummary } from '@/types/api'

/* ── URL -> Filter sync ─────────────────────────────────────────── */

export function parseFiltersFromParams(params: URLSearchParams): {
  sort: MasterSort; category?: ServiceCategory; priceMin?: number; priceMax?: number
  minRating?: number; availableToday?: boolean
  latitude?: number; longitude?: number; radiusKm?: number
} {
  return {
    sort: (params.get('sort') as MasterSort) || 'DEFAULT',
    category: (params.get('category') as ServiceCategory) || undefined,
    priceMin: params.get('priceMin') ? Number(params.get('priceMin')) : undefined,
    priceMax: params.get('priceMax') ? Number(params.get('priceMax')) : undefined,
    minRating: params.get('minRating') ? Number(params.get('minRating')) : undefined,
    availableToday: params.get('availableToday') === 'true' || undefined,
    latitude: params.get('latitude') ? Number(params.get('latitude')) : undefined,
    longitude: params.get('longitude') ? Number(params.get('longitude')) : undefined,
    radiusKm: params.get('radiusKm') ? Number(params.get('radiusKm')) : undefined,
  }
}

function countActiveFilters(f: ReturnType<typeof parseFiltersFromParams>): number {
  let n = 0
  if (f.sort && f.sort !== 'DEFAULT') n++
  if (f.category) n++
  if (f.priceMin != null) n++
  if (f.priceMax != null) n++
  if (f.minRating != null) n++
  if (f.availableToday) n++
  if (f.latitude != null) n++
  return n
}

/* ── Hook ────────────────────────────────────────────────────────── */

export interface UseCatalogFiltersOptions {
  cityName: string
}

export function useCatalogFilters({ cityName }: UseCatalogFiltersOptions) {
  const searchParams = useSearchParams()
  const router = useRouter()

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
  const urlFilters = parseFiltersFromParams(searchParams)
  const nearbyActive = urlFilters.latitude != null && urlFilters.longitude != null
  const activeFilterCount = countActiveFilters(urlFilters)

  const masterFilters: MasterFilters = {
    city: cityName,
    q: debouncedQuery || undefined,
    sort: urlFilters.sort,
    category: urlFilters.category,
    priceMin: urlFilters.priceMin,
    priceMax: urlFilters.priceMax,
    minRating: urlFilters.minRating,
    availableToday: urlFilters.availableToday,
    latitude: urlFilters.latitude,
    longitude: urlFilters.longitude,
    radiusKm: urlFilters.radiusKm,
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
    updateUrl({ q: query.trim() || undefined })
  }, [query, updateUrl])

  const handleCategoryChange = useCallback((cat: ServiceCategory | undefined) => {
    updateUrl({ category: cat })
  }, [updateUrl])

  const handleFilterChange = useCallback((partial: Partial<MasterFilters>) => {
    const updates: Record<string, string | undefined> = {}
    if ('sort' in partial) updates.sort = partial.sort
    if ('category' in partial) updates.category = partial.category
    if ('priceMin' in partial) updates.priceMin = partial.priceMin?.toString()
    if ('priceMax' in partial) updates.priceMax = partial.priceMax?.toString()
    if ('minRating' in partial) updates.minRating = partial.minRating?.toString()
    if ('availableToday' in partial) updates.availableToday = partial.availableToday ? 'true' : undefined
    if ('latitude' in partial) updates.latitude = partial.latitude?.toString()
    if ('longitude' in partial) updates.longitude = partial.longitude?.toString()
    if ('radiusKm' in partial) updates.radiusKm = partial.radiusKm?.toString()
    updateUrl(updates)
  }, [updateUrl])

  const handleFilterReset = useCallback(() => {
    setQuery('')
    router.replace('?', { scroll: false })
  }, [router])

  /* ── Search analytics ── */
  const lastSearchKeyRef = useRef('')
  function trackSearch(masters: MasterProfileSummary[] | undefined) {
    if (!masters || !debouncedQuery) return
    const key = `${debouncedQuery}:${masters.length}`
    if (key === lastSearchKeyRef.current) return
    lastSearchKeyRef.current = key
    if (masters.length === 0) {
      track('search_no_results', { query: debouncedQuery })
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
    urlFilters,
    nearbyActive,
    activeFilterCount,
    masterFilters,
    updateUrl,
    handleSearch,
    handleCategoryChange,
    handleFilterChange,
    handleFilterReset,
    trackSearch,
    handleSearchResultClick,
    hasActiveFilters,
  }
}
