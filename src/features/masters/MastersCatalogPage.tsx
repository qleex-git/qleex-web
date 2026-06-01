'use client'

import { useState, useMemo, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { useMastersList, normalizeFilters, type MasterFilters } from '@/hooks/useMasters'
import { useVirtualizedGrid } from '@/hooks/useVirtualizedGrid'
import { useCityStore, findCityByToken } from '@/stores/city'
import { useCatalogFilters } from '@/hooks/useCatalogFilters'
import { useCatalogGeo } from '@/hooks/useCatalogGeo'
import { LocationPrePrompt } from '@/components/permissions/LocationPrePrompt'
import { PullToRefreshWrapper } from '@/components/shared/PullToRefreshWrapper'
import { ScrollToTopButton } from '@/components/shared/ScrollToTopButton'
import { cn } from '@/lib/utils'
import { SlidersHorizontal, MapPin } from 'lucide-react'
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { useMediaQuery } from '@/hooks/useMediaQuery'

import { CatalogHero } from './sections/CatalogHero'
import { CatalogFilters } from './sections/CatalogFilters'
import { DesktopFilterDrawer } from './sections/DesktopFilterDrawer'
import { MasterCard, MasterCardSkeleton } from '@/components/shared/MasterCard'
import { FeaturedSection } from './sections/FeaturedSection'
import { CatalogEmptyState } from './sections/CatalogEmptyState'

import dynamic from 'next/dynamic'
import type { MasterSort, MasterProfileSummary, ServiceCategory } from '@/types/api'

const LazyCatalogMapView = dynamic(
  () => import('./sections/CatalogMapView').then((m) => ({ default: m.CatalogMapView })),
  { ssr: false, loading: () => <div className="h-[70vh] animate-pulse rounded-2xl bg-surface-tinted" /> },
)

/* ── Types (keep — SSR page.tsx depends on these exports) ──────── */

export interface InitialQuery {
  city?: string
  q?: string
  sort?: MasterSort
  category?: ServiceCategory
}

interface Props {
  readonly initialQuery: InitialQuery
  readonly initialData: MasterProfileSummary[] | null
}

/* ── Component ─────────────────────────────────────────────────── */

export function MastersCatalogPage({ initialQuery, initialData }: Props) {
  const queryClient = useQueryClient()
  const { selectedCity, setCity } = useCityStore()
  const router = useRouter()
  const isDesktop = useMediaQuery('(min-width: 768px)')

  /* ── Filters hook ── */
  // City: the URL `?city=` (set by home links / the TopBar picker) wins;
  // `selectedCity` is only the fallback when the URL has no city.
  const filters = useCatalogFilters({ fallbackCityName: selectedCity.name })
  const cityName = filters.cityName
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

  /* ── Keep the global city store in step with the URL ── */
  // Arriving via a `?city=<slug>` link (or the TopBar picker writing the URL)
  // is the source of truth; mirror it into the store so the TopBar chip and
  // other surfaces show the same city. Reads the LIVE URL token (the same
  // source `cityName` uses), not the SSR-frozen prop, so soft nav / back-forward
  // stay consistent. Idempotent (guarded on id), so it never loops with the
  // picker — which calls setCity before writing the URL.
  const urlCityToken = filters.urlCity
  useEffect(() => {
    if (!urlCityToken) return
    const city = findCityByToken(urlCityToken)
    if (city && city.id !== selectedCity.id) setCity(city)
  }, [urlCityToken, selectedCity.id, setCity])

  /* ── Geo hook ── */
  const geo = useCatalogGeo({
    nearbyActive: filters.nearbyActive,
    currentSort: filters.urlFilters.sort,
    updateUrl: filters.updateUrl,
  })

  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid')

  /* ── SSR cache seeding ── */
  const seededRef = useRef(false)
  useEffect(() => {
    if (seededRef.current || !initialData) return
    // Only seed when the URL pins a city. Without `?city=`, the server fetched
    // an all-city list while the client query is keyed on the store city name —
    // the seed key could never match, or worse collide and flash all-city data
    // under a city key. Skip and let the client fetch the correct city list.
    if (!initialQuery.city) { seededRef.current = true; return }

    // The server fetch only applies city/q/sort/category (see masters/page.tsx
    // `buildFetchPath`). If the URL also carries client-only filters
    // (price/rating/geo/availableToday), the SSR list is unfiltered for those —
    // seeding it under the client's key would briefly show wrong results, so
    // skip and let the client fetch the correctly-filtered list.
    const f = filters.urlFilters
    const hasClientOnlyFilters =
      f.priceMin != null || f.priceMax != null || f.minRating != null ||
      f.availableToday === true || f.latitude != null || f.longitude != null
    if (hasClientOnlyFilters) { seededRef.current = true; return }

    // Mirror EXACTLY the key useMastersList builds on first paint:
    // ['masters', normalizeFilters(filters), listingType]. `cityName` is the
    // resolved backend name (matches the server fetch), and useDebounce seeds
    // its initial value synchronously so debouncedQuery === the URL `q` here.
    const serverFilters: MasterFilters = {
      city: cityName,
      q: initialQuery.q,
      sort: initialQuery.sort ?? 'DEFAULT',
      category: initialQuery.category,
    }
    queryClient.setQueryData(
      ['masters', normalizeFilters(serverFilters), 'all'],
      initialData,
    )
    seededRef.current = true
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  /* ── Data fetching ── */
  const { data: masters, isLoading, error, refetch } = useMastersList(filters.masterFilters)

  const featured = useMemo(
    () => (!filters.debouncedQuery && masters ? masters.filter(m => m.featured) : []),
    [masters, filters.debouncedQuery],
  )

  const rest = useMemo(
    () => masters ?? [],
    [masters],
  )

  /* ── Virtualization ── */
  const grid = useVirtualizedGrid<MasterProfileSummary>({
    items: rest,
    enabled: !isLoading,
  })

  /* ── Search analytics ── */
  useEffect(() => {
    filters.trackSearch(masters)
  }, [masters, filters.debouncedQuery, selectedCity.name]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ── Escape key for filter panel ── */
  useEffect(() => {
    if (!mobileFiltersOpen) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setMobileFiltersOpen(false) }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [mobileFiltersOpen])

  /* ── Computed ── */
  const totalCount = masters?.length ?? 0

  /* ── Filter content (rendered inside popover sheet) ── */
  const filterContent = (
    <CatalogFilters
      filters={filters.masterFilters}
      onChange={filters.handleFilterChange}
      onReset={filters.handleFilterReset}
      hasGeo={geo.geoPermission.isSupported}
      onNearbyToggle={geo.handleNearbyToggle}
    />
  )

  /* ── Render ── */
  return (
    <PullToRefreshWrapper onRefresh={async () => { await refetch() }} page="masters">
      <div className="relative min-h-dvh overflow-hidden">
        {/* ── Page-wide ambient gradient (like homepage) ── */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `
              radial-gradient(ellipse 120% 80% at 20% 0%, rgba(var(--raw-violet-rgb), 0.10) 0%, transparent 60%),
              radial-gradient(ellipse 100% 70% at 80% 0%, rgba(var(--raw-gold-rgb), 0.07) 0%, transparent 50%),
              radial-gradient(ellipse 140% 60% at 50% 0%, rgba(var(--raw-violet-rgb), 0.12) 0%, transparent 50%),
              linear-gradient(180deg, var(--raw-violet-light) 0%, var(--raw-violet-light) 25%, var(--q-surface-base) 60%)
            `,
          }}
        />

        {/* ── Decorative blobs ── */}
        <div
          className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full opacity-20 blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--raw-violet) 0%, transparent 70%)' }}
        />
        <div
          className="pointer-events-none absolute -right-24 top-16 h-80 w-80 rounded-full opacity-15 blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--raw-gold) 0%, transparent 70%)' }}
        />

        {/* ═══ HERO ═══ */}
        <div className="relative z-10 mx-auto max-w-screen-2xl px-5 sm:px-8 lg:px-12">
          <CatalogHero
            cityName={cityName}
            masterCount={totalCount}
            searchQuery={filters.query}
            onSearchChange={filters.setQuery}
            onSearch={filters.handleSearch}
            viewMode={viewMode}
            onViewModeToggle={() => setViewMode((v) => (v === 'grid' ? 'map' : 'grid'))}
            activeCategory={filters.urlFilters.category}
            onCategoryChange={filters.handleCategoryChange}
          />
        </div>

        {/* ═══ FEATURED RAIL ═══ */}
        {featured.length > 0 && (
          <div className="relative z-10 mx-auto max-w-screen-2xl px-5 sm:px-8 lg:px-12">
            <FeaturedSection
              masters={featured}
              onTapMaster={(id) => {
                const idx = featured.findIndex(m => m.id === id)
                filters.handleSearchResultClick(id, idx)
                const master = featured.find(m => m.id === id)
                router.push(`/masters/${encodeURIComponent(master?.slug || id)}`)
              }}
            />
          </div>
        )}

        {/* ═══ MAIN CONTENT ═══ */}
        <div className="relative z-10 mx-auto max-w-screen-2xl px-5 pb-24 sm:px-8 lg:px-12">
          <div className="pt-8 md:pt-10">
            {/* ── Filter FAB + popover (all screen sizes) ── */}
            <button
              onClick={() => setMobileFiltersOpen(true)}
              className={cn(
                'fixed left-1/2 z-50 -translate-x-1/2 md:bottom-8',
                'flex items-center gap-2 rounded-full px-7 py-3.5',
                'bg-primary text-sm font-bold text-white',
                'shadow-[0_8px_32px_rgba(var(--raw-violet-rgb),0.35)]',
                'transition-all duration-300 active:scale-[0.95]',
              )}
              style={{ bottom: 'calc(var(--bottom-nav-h, 3.5rem) + var(--sai-bottom, 0px) + 0.75rem)' }}
            >
              <SlidersHorizontal size={16} />
              Фильтры
              {filters.activeFilterCount > 0 && (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/25 text-[10px] font-bold">
                  {filters.activeFilterCount}
                </span>
              )}
            </button>

            {/* Desktop: Vanity Drawer — rising bottom panel */}
            {isDesktop && (
              <DesktopFilterDrawer
                open={mobileFiltersOpen}
                onClose={() => setMobileFiltersOpen(false)}
                filters={filters.masterFilters}
                onFilterChange={filters.handleFilterChange}
                onFilterReset={filters.handleFilterReset}
                hasGeo={geo.geoPermission.isSupported}
                nearbyActive={filters.nearbyActive}
                onNearbyToggle={geo.handleNearbyToggle}
              />
            )}

            {/* Mobile: bottom drawer */}
            {!isDesktop && (
              <Drawer open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
                <DrawerContent className="max-h-[85svh]">
                  <DrawerHeader className="pb-2">
                    <DrawerTitle className="font-display text-[18px] font-semibold">Фильтры</DrawerTitle>
                  </DrawerHeader>
                  <div className="overflow-y-auto overscroll-contain flex-1 px-4 pb-4">
                    {filterContent}
                    <button
                      onClick={() => setMobileFiltersOpen(false)}
                      className="mt-4 w-full rounded-full bg-primary py-3.5 text-[15px] font-bold text-white transition-colors hover:bg-primary/90"
                    >
                      Показать результаты
                    </button>
                  </div>
                </DrawerContent>
              </Drawer>
            )}

            {/* ── Content area ── */}
            <main>
              {/* Spacer before content */}
              <div className="mb-6" />

              {/* Geo status */}
              {geo.geoError && (
                <p data-testid="geo-error" className="mb-4 text-xs text-state-error">{geo.geoError}</p>
              )}
              {filters.nearbyActive && !geo.geoError && (
                <p data-testid="geo-active" className="mb-4 flex items-center gap-1 text-xs text-text-muted">
                  <MapPin size={11} /> Используется ваше местоположение
                </p>
              )}

              {/* ── MAP VIEW ── */}
              {viewMode === 'map' && !isLoading && (
                <LazyCatalogMapView
                  masters={rest}
                  userLocation={filters.nearbyActive && filters.masterFilters.latitude != null && filters.masterFilters.longitude != null
                    ? { lat: filters.masterFilters.latitude, lng: filters.masterFilters.longitude }
                    : null}
                  cityName={cityName}
                  onMasterClick={(id, idx) => {
                    filters.handleSearchResultClick(id, idx)
                    const master = rest.find(m => m.id === id)
                    router.push(`/masters/${encodeURIComponent(master?.slug || id)}`)
                  }}
                  isLoading={isLoading}
                  radiusKm={filters.masterFilters.radiusKm ? Number(filters.masterFilters.radiusKm) : undefined}
                  onRadiusChange={(km) => filters.handleFilterChange({ radiusKm: km })}
                  nearbyActive={filters.nearbyActive}
                />
              )}

              {/* Loading state */}
              {isLoading && (
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {Array.from({ length: 6 }, (_, i) => (
                    <MasterCardSkeleton key={i} />
                  ))}
                </div>
              )}

              {/* Error state */}
              {error && !isLoading && (
                <div data-testid="masters-error" className="py-16 text-center text-text-secondary">
                  <p className="font-medium">Не удалось загрузить мастеров</p>
                  <p className="mt-1 text-sm text-text-muted">
                    Проверьте соединение и попробуйте снова
                  </p>
                </div>
              )}

              {/* Empty state */}
              {!isLoading && !error && rest.length === 0 && featured.length === 0 && (
                <div data-testid="masters-empty">
                <CatalogEmptyState
                  reason={filters.hasActiveFilters ? 'no_results' : 'no_supply'}
                  cityName={cityName}
                  onReset={filters.hasActiveFilters ? filters.handleFilterReset : undefined}
                  onBrowseAll={filters.handleFilterReset}
                />
                </div>
              )}

              {/* ── Virtualized grid (grid mode only) ── */}
              {viewMode === 'grid' && !isLoading && rest.length > 0 && (
                <>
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
                            className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
                            style={{
                              position: 'absolute',
                              top: 0,
                              left: 0,
                              right: 0,
                              transform: `translateY(${vRow.start}px)`,
                            }}
                          >
                            {rowItems.map((master, ci) => {
                              const globalIdx = featured.length + vRow.index * grid.columnCount + ci
                              return (
                                // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events
                          <div key={master.id} onClick={() => filters.handleSearchResultClick(master.id, globalIdx)}>
                                  <MasterCard master={master} index={globalIdx} />
                                </div>
                              )
                            })}
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                      {rest.map((master, i) => {
                        const globalIdx = featured.length + i
                        return (
                          // Wrapping in a <button> nested with the FavoriteButton inside
                          // MasterCard violates HTML (button-in-button) and causes a React
                          // hydration error. The card's internal <Link> already provides
                          // navigation; this outer wrapper is just an analytics click hook,
                          // so a div with role/tabIndex/keydown is the correct semantic.
                          // eslint-disable-next-line jsx-a11y/no-static-element-interactions
                          <div
                            key={master.id}
                            onClick={() => filters.handleSearchResultClick(master.id, globalIdx)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault()
                                filters.handleSearchResultClick(master.id, globalIdx)
                              }
                            }}
                          >
                            <MasterCard master={master} index={globalIdx} />
                          </div>
                        )
                      })}
                    </div>
                  )}
                </>
              )}

              {/* spacer */}
              <div className="h-8" />
            </main>
          </div>
        </div>

        {/* spacer before footer (rendered by layout) */}
        <div className="h-4" />

        {/* ── Overlays ── */}
        <LocationPrePrompt
          open={geo.showGeoPrompt}
          onOpenChange={geo.setShowGeoPrompt}
          onLocationGranted={geo.applyGeoLocation}
          onDismiss={() => geo.setGeoError(null)}
        />
        <ScrollToTopButton page="masters" />
      </div>
    </PullToRefreshWrapper>
  )
}
