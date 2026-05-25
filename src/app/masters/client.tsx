'use client'

import { useState, useMemo, useRef, useEffect, useCallback } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { Input } from '@/components/ui/input'
import { MasterCard, MasterCardSkeleton } from '@/components/shared/MasterCard'
import { SortChips } from '@/components/shared/SortChips'
import { FilterBar } from '@/components/shared/FilterBar'
import { PullToRefreshWrapper } from '@/components/shared/PullToRefreshWrapper'
import { ScrollToTopButton } from '@/components/shared/ScrollToTopButton'
import { useMastersList, normalizeFilters, type MasterFilters } from '@/hooks/useMasters'
import { useVirtualizedGrid } from '@/hooks/useVirtualizedGrid'
import { useDebounce } from '@/hooks/useDebounce'
import { useCityStore } from '@/stores/city'
import { CityEmptyState } from '@/components/shared/CityEmptyState'
import { LocationPrePrompt } from '@/components/permissions/LocationPrePrompt'
import { usePermission } from '@/hooks/usePermission'
import { MapPin, Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import { track } from '@/lib/analytics'
import type { MasterSort, MasterProfileSummary, ServiceCategory } from '@/types/api'

/** Params normalized by the server component (no geolocation, no invalid values) */
export interface InitialQuery {
  city?: string
  q?: string
  sort?: MasterSort
  category?: ServiceCategory
}

interface Props {
  initialQuery: InitialQuery
  initialData: MasterProfileSummary[] | null
}

function parseFiltersFromParams(params: URLSearchParams): {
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

export function MastersCatalogClient({ initialQuery, initialData }: Props) {
  const queryClient = useQueryClient()
  const { selectedCity } = useCityStore()
  const searchParams = useSearchParams()
  const router = useRouter()
  const [query, setQuery] = useState(searchParams.get('q') ?? '')
  const debouncedQuery = useDebounce(query.trim(), 300)
  const [isStuck, setIsStuck] = useState(false)
  const sentinelRef = useRef<HTMLDivElement>(null)

  const urlFilters = parseFiltersFromParams(searchParams)
  const sort = urlFilters.sort
  const nearbyActive = urlFilters.latitude != null && urlFilters.longitude != null
  const [geoError, setGeoError] = useState<string | null>(null)
  const [showGeoPrompt, setShowGeoPrompt] = useState(false)
  const prevSortRef = useRef<MasterSort>('DEFAULT')
  const geoPermission = usePermission('geolocation')

  const masterFilters: MasterFilters = {
    city: selectedCity.name,
    q: debouncedQuery || undefined,
    sort,
    category: urlFilters.category,
    priceMin: urlFilters.priceMin,
    priceMax: urlFilters.priceMax,
    minRating: urlFilters.minRating,
    availableToday: urlFilters.availableToday,
    latitude: urlFilters.latitude,
    longitude: urlFilters.longitude,
    radiusKm: urlFilters.radiusKm,
  }

  // Seed TanStack Query cache with server-fetched data on mount
  const seededRef = useRef(false)
  useEffect(() => {
    if (seededRef.current || !initialData) return
    const serverFilters: MasterFilters = {
      city: initialQuery.city,
      q: initialQuery.q,
      sort: initialQuery.sort ?? 'DEFAULT',
      category: initialQuery.category,
    }
    queryClient.setQueryData(
      ['masters', normalizeFilters(serverFilters)],
      initialData,
    )
    seededRef.current = true
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const { data: masters, isLoading, error, refetch } = useMastersList(masterFilters)

  const hasActiveFilters = !!(urlFilters.category || urlFilters.priceMin != null || urlFilters.priceMax != null || urlFilters.minRating != null || urlFilters.availableToday || nearbyActive)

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

  function handleSortChange(newSort: MasterSort) {
    updateUrl({ sort: newSort })
  }

  function handleFilterChange(newFilters: MasterFilters) {
    updateUrl({
      category: newFilters.category,
      priceMin: newFilters.priceMin?.toString(),
      priceMax: newFilters.priceMax?.toString(),
      minRating: newFilters.minRating?.toString(),
      availableToday: newFilters.availableToday ? 'true' : undefined,
    })
  }

  const applyGeoLocation = useCallback((coords: { lat: number; lng: number }) => {
    setGeoError(null)
    updateUrl({
      latitude: coords.lat.toFixed(4),
      longitude: coords.lng.toFixed(4),
      radiusKm: '10',
      sort: 'DISTANCE',
    })
  }, [updateUrl])

  const handleNearbyToggle = useCallback(() => {
    if (nearbyActive) {
      // Disable nearby — restore previous sort
      const restoredSort = prevSortRef.current
      updateUrl({
        latitude: undefined,
        longitude: undefined,
        radiusKm: undefined,
        sort: restoredSort !== 'DISTANCE' ? restoredSort : undefined,
      })
      setGeoError(null)
    } else {
      // Enable nearby — use pre-prompt flow
      if (!navigator.geolocation) {
        setGeoError('Геолокация не поддерживается')
        return
      }
      prevSortRef.current = sort !== 'DISTANCE' ? sort : 'DEFAULT'

      if (geoPermission.isGranted) {
        // Already granted — skip pre-prompt
        navigator.geolocation.getCurrentPosition(
          (pos) => applyGeoLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
          () => setGeoError('Не удалось определить местоположение'),
          { enableHighAccuracy: false, timeout: 10000 },
        )
      } else if (geoPermission.isDenied) {
        setGeoError('Геолокация отключена. Включите в настройках браузера.')
      } else {
        // prompt/unknown — show pre-prompt sheet
        setShowGeoPrompt(true)
      }
    }
  }, [nearbyActive, sort, updateUrl, geoPermission, applyGeoLocation])

  function resetFilters() {
    setQuery('')
    setGeoError(null)
    router.replace('?', { scroll: false })
  }

  const featured = useMemo(
    () => (!debouncedQuery && masters ? masters.filter((m) => m.featured) : []),
    [masters, debouncedQuery],
  )

  const rest = useMemo(
    () => (masters ? (debouncedQuery ? masters : masters.filter((m) => !m.featured)) : []),
    [masters, debouncedQuery],
  )

  const grid = useVirtualizedGrid<MasterProfileSummary>({
    items: rest,
    enabled: !isLoading,
  })

  // Search analytics
  const lastSearchKeyRef = useRef('')
  useEffect(() => {
    if (!masters || !debouncedQuery) return
    const key = `${debouncedQuery}:${masters.length}`
    if (key === lastSearchKeyRef.current) return
    lastSearchKeyRef.current = key
    if (masters.length === 0) {
      track('search_no_results', { query: debouncedQuery })
    } else {
      track('search_performed', { query: debouncedQuery, resultCount: masters.length, city: selectedCity.name })
    }
  }, [masters, debouncedQuery, selectedCity.name])

  const handleSearchResultClick = useCallback((masterId: string, position: number) => {
    track('search_result_clicked', { masterId, position, query: debouncedQuery || '' })
  }, [debouncedQuery])

  // Sticky search shadow via IntersectionObserver
  useEffect(() => {
    const el = sentinelRef.current
    if (!el) return
    const io = new IntersectionObserver(
      // Wave 11a — IntersectionObserver always fires with at least one
      // entry per observed target; destructuring index 0 is safe.
      ([entry]) => { setIsStuck(!entry!.isIntersecting) },
      { threshold: [1], rootMargin: '-1px 0px 0px 0px' }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <PullToRefreshWrapper onRefresh={async () => { await refetch() }} page="masters">
    <div className="mx-auto max-w-lg md:max-w-2xl lg:max-w-4xl px-4 pt-4">
      <h1 data-testid="masters-heading" className="text-xl font-bold mb-3 text-foreground font-display">
        Мастера · {selectedCity.name}
      </h1>

      {/* Sentinel for sticky shadow detection */}
      <div ref={sentinelRef} className="h-px" />

      {/* Sticky search + sort — sticks just below the TopBar (which itself
          sits below the banner stack via --banner-stack-h). */}
      <div
        data-testid="masters-sticky-search"
        className={cn(
          'sticky z-10 bg-surface-base/95 backdrop-blur pb-3 -mx-4 px-4 transition-shadow',
          isStuck && 'shadow-sm',
        )}
        style={{ top: 'calc(var(--topbar-h) + var(--banner-stack-h, 0px))' }}
      >
        {/* Search */}
        <div className="relative mb-3">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
          />
          <Input
            data-testid="masters-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по имени или услуге"
            className="pl-9 rounded-full border-border-interactive bg-surface-base focus:border-border-focus placeholder:text-text-placeholder"
          />
        </div>

        {/* Sort */}
        <SortChips value={sort} onChange={handleSortChange} hasGeoOrigin={nearbyActive} />

        {/* Filters */}
        <div className="mt-2">
          <FilterBar
            filters={masterFilters}
            onChange={handleFilterChange}
            nearbyActive={nearbyActive}
            onNearbyToggle={handleNearbyToggle}
          />
        </div>
        {geoError && (
          <p data-testid="geo-error" className="text-xs text-state-error mt-1">{geoError}</p>
        )}
        <LocationPrePrompt
          open={showGeoPrompt}
          onOpenChange={setShowGeoPrompt}
          onLocationGranted={applyGeoLocation}
          onDismiss={() => setGeoError(null)}
        />
        {nearbyActive && !geoError && (
          <p data-testid="geo-active" className="text-xs text-text-muted mt-1 flex items-center gap-1">
            <MapPin size={11} /> Используется ваше местоположение
          </p>
        )}
      </div>

      {/* List */}
      <div className="pb-4 space-y-4 pt-3 cv-auto">
        {isLoading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {Array.from({ length: 6 }).map((_, i) => <MasterCardSkeleton key={i} />)}
          </div>
        )}

        {error && (
          <div data-testid="masters-error" className="text-center py-12 text-text-secondary">
            <p>Не удалось загрузить мастеров</p>
            <p className="text-sm mt-1 text-text-muted">Проверьте соединение и попробуйте снова</p>
          </div>
        )}

        {!isLoading && !error && featured.length === 0 && rest.length === 0 && (
          <div data-testid="masters-empty">
            {query || hasActiveFilters ? (
              <CityEmptyState
                reason="no_filter_results"
                cityName={selectedCity.name}
                cityId={selectedCity.id}
              />
            ) : (
              <CityEmptyState
                reason="no_supply"
                cityName={selectedCity.name}
                cityId={selectedCity.id}
              />
            )}
            {(query || hasActiveFilters) && (
              <div className="text-center -mt-8 pb-4">
                <button
                  type="button"
                  data-testid="reset-filters"
                  onClick={resetFilters}
                  className="text-sm text-primary font-medium hover:underline"
                >
                  Сбросить фильтры
                </button>
              </div>
            )}
          </div>
        )}

        {/* Featured section */}
        {featured.length > 0 && (
          <>
            <p className="text-sm font-semibold text-text-deep font-display">Рекомендуемые</p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {featured.map((master, i) => (
                // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events
              <div key={master.id} onClick={() => handleSearchResultClick(master.id, i)}>
                  <MasterCard master={master} featured index={i} />
                </div>
              ))}
            </div>
          </>
        )}

        {/* All masters section */}
        {rest.length > 0 && (
          <>
            {featured.length > 0 && <div className="h-2" />}
            {grid.active ? (
              <div role="list" style={{ height: grid.totalHeight, position: 'relative' }}>
                {grid.virtualRows.map((vRow) => {
                  const rowItems = grid.getRowItems(vRow.index)
                  return (
                    <div
                      key={vRow.index}
                      ref={grid.measureRef}
                      data-index={vRow.index}
                      role="listitem"
                      className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3"
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        transform: `translateY(${vRow.start}px)`,
                      }}
                    >
                      {rowItems.map((master, ci) => {
                        const globalIndex = featured.length + vRow.index * grid.columnCount + ci
                        return (
                          // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events
                          <div key={master.id} onClick={() => handleSearchResultClick(master.id, globalIndex)}>
                            <MasterCard
                              master={master}
                              index={globalIndex}
                            />
                          </div>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {rest.map((master, i) => (
                  // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events
                  <div key={master.id} onClick={() => handleSearchResultClick(master.id, featured.length + i)}>
                    <MasterCard master={master} index={featured.length + i} />
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
    <ScrollToTopButton page="masters" />
    </PullToRefreshWrapper>
  )
}
