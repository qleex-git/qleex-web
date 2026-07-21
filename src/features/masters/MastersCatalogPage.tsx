'use client'

import { useState, useMemo, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useMastersList, useMastersAvailability } from '@/hooks/useMasters'
import { useVirtualizedGrid } from '@/hooks/useVirtualizedGrid'
import { useCityStore, findCityByToken } from '@/stores/city'
import { useCatalogFilters } from '@/hooks/useCatalogFilters'
import { isMastersAvailabilityEnabled } from '@/lib/masters-availability'
import { useCatalogGeo } from '@/hooks/useCatalogGeo'
import { LocationPrePrompt } from '@/components/permissions/LocationPrePrompt'
import { RadiusFilterChips } from '@/components/masters/RadiusFilterChips'
import { MetroDistrictFilter } from '@/components/masters/MetroDistrictFilter'
import { trackRadiusFilter } from '@/lib/location/analytics'
import { PullToRefreshWrapper } from '@/components/shared/PullToRefreshWrapper'
import { ScrollToTopButton } from '@/components/shared/ScrollToTopButton'
import { cn } from '@/lib/utils'
import { SlidersHorizontal, MapPin } from 'lucide-react'
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useScrollDirection } from '@/hooks/useScrollDirection'

import { CatalogHero } from './sections/CatalogHero'
import { CatalogFilters } from './sections/CatalogFilters'
import { CatalogResultsToolbar } from './sections/CatalogResultsToolbar'
import { groupByMatchTier, normalizeMatchTier, tierDividerLabel, type TierGroup } from './tiering'
import { getCategoryLabel } from '@/lib/categories'
import { DesktopFilterDrawer } from './sections/DesktopFilterDrawer'
import { MasterCard, MasterCardSkeleton } from '@/components/shared/MasterCard'
import { WaitlistSheet } from '@/components/shared/WaitlistSheet'
import { FeaturedSection } from './sections/FeaturedSection'
import { CatalogEmptyState } from './sections/CatalogEmptyState'
import { CatalogSplitView } from './sections/CatalogSplitView'

import { resolveSsrSeed, type InitialQuery } from './ssrSeed'

import dynamic from 'next/dynamic'
import type { MasterProfileSummary } from '@/types/api'

const LazyCatalogMapView = dynamic(
  () => import('./sections/CatalogMapView').then((m) => ({ default: m.CatalogMapView })),
  { ssr: false, loading: () => <div className="h-[70dvh] animate-pulse rounded-2xl bg-surface-tinted" /> },
)

/* ── Types (keep — SSR page.tsx depends on these exports) ──────── */

// Живёт в ./ssrSeed (чистый модуль, тестируется без React); ре-экспорт держим,
// потому что на него ссылаются серверные page.tsx и SeoCatalogLanding.
export type { InitialQuery } from './ssrSeed'

interface Props {
  readonly initialQuery: InitialQuery
  readonly initialData: MasterProfileSummary[] | null
  /**
   * Встроен в SEO-обвязку (`SeoCatalogLanding`), у которой уже есть свой H1.
   * Прячет собственный заголовок Hero, чтобы на странице не было двух H1,
   * и — важнее — объявляет, что ОБЛАСТЬ ВЫДАЧИ задаёт сам маршрут посадочной
   * (город из пути / «вся РФ»), а не город из глобального стора.
   */
  readonly embedded?: boolean
}

/* ── Component ─────────────────────────────────────────────────── */

export function MastersCatalogPage({ initialQuery, initialData, embedded = false }: Props) {
  const { selectedCity, setCity } = useCityStore()
  const router = useRouter()
  const isDesktop = useMediaQuery('(min-width: 768px)')
  // Mobile: drop the filter FAB away while scrolling down, restore on scroll up.
  const scrollDir = useScrollDirection(140)
  const fabHidden = !isDesktop && scrollDir === 'down'

  /* ── Filters hook ── */
  // City: the URL `?city=` (set by home links / the TopBar picker) always wins.
  // The FALLBACK differs by surface:
  //   • /masters — the store city (geo/cookie-derived personal default);
  //   • SEO landing (`embedded`) — the city the ROUTE is about, or "" for the
  //     all-Russia category landing.
  // Before this, a landing always fell back to the store city: /cities/moscow
  // opened by a user whose store said Kazan server-rendered a Moscow H1 over a
  // Kazan master list, and /categories/manicure silently narrowed the "по всей
  // РФ" page to one city. The path IS the scope — the store must not override it.
  const landingCityName = embedded
    ? (initialQuery.city ? findCityByToken(initialQuery.city)?.name ?? initialQuery.city : '')
    : undefined
  const filters = useCatalogFilters({
    fallbackCityName: landingCityName ?? selectedCity.name,
    // Та же история для КАТЕГОРИИ: у посадочной она в пути, а не в `?category=`,
    // поэтому клиентский запрос её терял и /categories/manicure под заголовком
    // «Маникюр» показывал вообще всех мастеров.
    fallbackCategory: embedded ? initialQuery.category : undefined,
  })
  const cityName = filters.cityName
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  // City-supply demand-capture sheet (empty-catalog «no supply» funnel).
  const [supplyNotifyOpen, setSupplyNotifyOpen] = useState(false)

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

  /* ── SSR seeding (synchronous — runs on the SERVER too) ── */
  // Previously this was a `queryClient.setQueryData` inside `useEffect`. Effects
  // never run during server rendering, so the first HTML held skeletons and the
  // SEO landings shipped a page with no masters on it — the whole point of this
  // change. `resolveSsrSeed` is a pure key-equality check; when it matches, the
  // list goes in as react-query `initialData`, which is placed in the cache
  // synchronously under the CURRENT key, server and client alike.
  const ssrSeed = useMemo(
    () =>
      resolveSsrSeed({
        initialQuery,
        initialData,
        clientFilters: filters.masterFilters,
        listingType: 'all',
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [initialQuery, initialData, JSON.stringify(filters.masterFilters)],
  )

  /* ── Availability mode (slot-accurate date/time filter) ── */
  const availabilityEnabled = isMastersAvailabilityEnabled()
  const availabilityMode = availabilityEnabled && !!filters.urlFilters.availableDate
  const AVAIL_PAGE_SIZE = 24
  const [availPage, setAvailPage] = useState(0)
  // Reset to the first page whenever the availability query shape changes.
  // "Adjust state during render" pattern (https://react.dev/learn/you-might-not-need-an-effect)
  // — the same approach useCatalogFilters uses for the URL→query sync.
  const availSignature = JSON.stringify([
    filters.urlFilters.availableDate, filters.urlFilters.timesOfDay, filters.masterFilters.sort,
    filters.masterFilters.city, filters.masterFilters.category, filters.masterFilters.priceMin,
    filters.masterFilters.priceMax, filters.masterFilters.minRating, filters.debouncedQuery,
  ])
  const [lastAvailSignature, setLastAvailSignature] = useState(availSignature)
  if (availSignature !== lastAvailSignature) {
    setLastAvailSignature(availSignature)
    setAvailPage(0)
  }

  const availabilityQuery = useMastersAvailability(filters.masterFilters, availPage, AVAIL_PAGE_SIZE)
  const availPageData = availabilityQuery.data

  /* ── Data fetching ── */
  // Exactly one query is active: availability mode disables the plain list, and
  // useMastersAvailability is itself disabled without a date.
  const listQuery = useMastersList(filters.masterFilters, {
    enabled: !availabilityMode,
    initialData: ssrSeed,
  })

  const masters = availabilityMode ? availPageData?.items : listQuery.data
  const isLoading = availabilityMode ? availabilityQuery.isLoading : listQuery.isLoading
  const error = availabilityMode ? availabilityQuery.error : listQuery.error
  const refetch = availabilityMode ? availabilityQuery.refetch : listQuery.refetch
  // keepPreviousData shows the prior page while the next loads — gate the
  // page-level banners/count on FRESH data so a stale page's truncated/degraded
  // flags or total don't flash during a page turn.
  const availFresh = availabilityMode && !availabilityQuery.isPlaceholderData
  const degraded = availFresh && availPageData?.degraded === true
  const truncated = availFresh && availPageData?.truncated === true
  const suggestedNextDate = availabilityMode ? availPageData?.suggestedNextDate : undefined

  // No featured rail in availability mode — it's a filtered, ranked view.
  const featured = useMemo(
    () => (!availabilityMode && !filters.debouncedQuery && masters ? masters.filter(m => m.featured) : []),
    [masters, filters.debouncedQuery, availabilityMode],
  )

  const rest = useMemo(
    () => masters ?? [],
    [masters],
  )

  /* ── Tiered search (category + q + явный tiered=true из чипа главной) ── */
  // Бэкенд включает ярусную выдачу и проставляет matchTier ТОЛЬКО при явном
  // opt-in (?tiered=true) вместе с q+category; между ярусами рисуем
  // разделители (avito-стиль). Без флага q+category — обычный строгий AND.
  const tieredMode = !availabilityMode && !!filters.masterFilters.tiered &&
    !!filters.masterFilters.q && !!filters.masterFilters.category
  const tierGroups: TierGroup<MasterProfileSummary>[] = useMemo(
    () => (tieredMode ? groupByMatchTier(rest) : [{ tier: 1, items: rest }]),
    [rest, tieredMode],
  )

  /* ── Desktop split layout (Airbnb/2GIS: list + sticky map) ── */
  // The DEFAULT desktop experience for the "grid" mode is a split view. Mobile
  // keeps the plain grid↔map toggle. Tiered results with rendered dividers fall
  // back to the standalone grid so the avito-style tier separators survive.
  const desktopSplit = isDesktop && viewMode === 'grid' && !(tieredMode && tierGroups.length > 1)

  // Masters that reach the map: tier-3 (other cities) never gets a pin.
  const mapMasters = useMemo(
    () => (tieredMode ? rest.filter((m) => normalizeMatchTier(m.matchTier) <= 2) : rest),
    [rest, tieredMode],
  )

  /* ── Virtualization ── */
  // Held off until AFTER hydration. With SSR data present the list is no longer
  // "loading" on the first render, so the virtualizer would activate on the
  // client immediately while the server (no `window`, hence inactive) emitted
  // the full grid — a guaranteed hydration mismatch. It also matters for SEO:
  // the first HTML carries EVERY card, not just the ~9 in the viewport.
  // One extra client render swaps in the virtualized grid; scroll restoration
  // and the row measurements are unaffected.
  const [hydrated, setHydrated] = useState(false)
  useEffect(() => setHydrated(true), [])

  const grid = useVirtualizedGrid<MasterProfileSummary>({
    items: rest,
    // Tier dividers split the list into separate grids — incompatible with the
    // row-chunked virtualizer. Plain grid ONLY when dividers will actually
    // render (≥2 tier groups); a single-tier result keeps virtualization +
    // scroll restoration.
    enabled: hydrated && !isLoading && !(tieredMode && tierGroups.length > 1),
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
  // Герой-счётчик обещает «N мастеров в {город}» — в ярусном режиме tier-3
  // мастера из ДРУГИХ городов в это число не входят (только tier 1–2).
  const sameCityCount = useMemo(
    () => (tieredMode ? rest.filter((m) => normalizeMatchTier(m.matchTier) < 3).length : rest.length),
    [rest, tieredMode],
  )
  const totalCount = availabilityMode ? (availPageData?.total ?? 0) : sameCityCount
  const totalPages = availabilityMode ? Math.ceil((availPageData?.total ?? 0) / AVAIL_PAGE_SIZE) : 1

  /* ── Filter content (rendered inside popover sheet) ── */
  const filterContent = (
    <CatalogFilters
      filters={filters.masterFilters}
      onChange={filters.handleFilterChange}
      onReset={filters.handleFilterReset}
      hasGeo={geo.geoPermission.isSupported}
      onNearbyToggle={geo.handleNearbyToggle}
      availabilityEnabled={availabilityEnabled}
      onDateChange={filters.handleDateChange}
      onTimesOfDayChange={filters.handleTimesOfDayChange}
    />
  )

  /* ── Render ── */
  return (
    <PullToRefreshWrapper onRefresh={async () => { await refetch() }} page="masters">
      {/* overflow-x-clip (not -hidden): clips the ambient orbs horizontally
          WITHOUT establishing a scroll container — the latter would defeat the
          sticky CatalogResultsToolbar below (sticky needs the viewport as its
          scroll ancestor). */}
      <div className="relative min-h-dvh overflow-x-clip">
        {/* ── Page-wide ambient gradient (like homepage) ── */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `
              radial-gradient(ellipse 120% 80% at 20% 0%, rgba(var(--q-primary-rgb), 0.10) 0%, transparent 60%),
              radial-gradient(ellipse 100% 70% at 80% 0%, rgba(var(--q-accent-rgb), 0.07) 0%, transparent 50%),
              radial-gradient(ellipse 140% 60% at 50% 0%, rgba(var(--q-primary-rgb), 0.12) 0%, transparent 50%),
              linear-gradient(180deg, var(--wash-tint) 0%, var(--wash-tint) 25%, var(--q-surface-base) 60%)
            `,
          }}
        />

        {/* ── Decorative blobs ── */}
        <div
          className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full opacity-20 blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--q-primary) 0%, transparent 70%)' }}
        />
        <div
          className="pointer-events-none absolute -right-24 top-16 h-80 w-80 rounded-full opacity-15 blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--q-accent) 0%, transparent 70%)' }}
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
            hideHeading={embedded}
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
                'shadow-[var(--shadow-brand-lg)]',
                'transition-all duration-300 active:scale-[0.95]',
                // Hide-on-scroll-down (mobile); -translate-x-1/2 stays for centering.
                fabHidden && 'pointer-events-none translate-y-[180%] opacity-0',
              )}
              aria-hidden={fabHidden || undefined}
              tabIndex={fabHidden ? -1 : undefined}
              style={{ bottom: 'calc(var(--bottom-nav-h, 3.5rem) + var(--sai-bottom, 0px) + 0.75rem)' }}
            >
              <SlidersHorizontal size={16} />
              Фильтры
              {filters.activeFilterCount > 0 && (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/25 text-2xs font-bold">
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
                availabilityEnabled={availabilityEnabled}
                onDateChange={filters.handleDateChange}
                onTimesOfDayChange={filters.handleTimesOfDayChange}
              />
            )}

            {/* Mobile: bottom drawer */}
            {!isDesktop && (
              <Drawer open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
                <DrawerContent className="max-h-[85svh]">
                  <DrawerHeader className="pb-2">
                    <DrawerTitle className="font-display text-lg font-semibold">Фильтры</DrawerTitle>
                  </DrawerHeader>
                  <div className="overflow-y-auto overscroll-contain flex-1 px-4 pb-4">
                    {filterContent}
                    <button
                      onClick={() => setMobileFiltersOpen(false)}
                      className="mt-4 w-full rounded-full bg-primary py-3.5 text-base font-bold text-white transition-colors hover:bg-primary/90"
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

              {/* Location filter row (Yandex-Eda-style) — grid view only. Radius
                  chips need geo; the metro/district picker self-hides in cities
                  without landmark data (Moscow-only today). */}
              {viewMode !== 'map' && (
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  {geo.geoPermission.isSupported && (
                    <RadiusFilterChips
                      activeRadiusKm={filters.nearbyActive ? (filters.masterFilters.radiusKm ?? null) : null}
                      disabled={geo.gpsAskActive}
                      onSelect={(km) => {
                        trackRadiusFilter({ radiusKm: km })
                        geo.setRadius(km)
                      }}
                    />
                  )}
                  <MetroDistrictFilter
                    metro={filters.masterFilters.metro ?? null}
                    district={filters.masterFilters.district ?? null}
                    onChange={(next) =>
                      filters.updateUrl({
                        metro: next.metro ?? undefined,
                        district: next.district ?? undefined,
                      })
                    }
                  />
                </div>
              )}

              {/* Geo status */}
              {geo.geoError && (
                <p data-testid="geo-error" className="mb-4 text-xs text-state-error">{geo.geoError}</p>
              )}
              {filters.nearbyActive && !geo.geoError && (
                <p data-testid="geo-active" className="mb-4 flex items-center gap-1 text-xs text-text-muted">
                  <MapPin size={11} /> Используется ваше местоположение
                </p>
              )}

              {/* Pinned results toolbar — count + visible sort + removable
                  active-filter chips + Сегодня/Завтра quick availability. It
                  surfaces the sort/filters otherwise buried in the FAB sheet.
                  Shown with results OR active filters (so chips stay removable
                  even at 0 results); hidden in map view, while loading/errored,
                  and in the pure no-supply state (nothing to sort/refine). */}
              {viewMode !== 'map' && !isLoading && !error && (rest.length > 0 || filters.hasActiveFilters) && (
                <CatalogResultsToolbar
                  count={totalCount}
                  filters={filters}
                  hasGeo={geo.geoPermission.isSupported}
                  onNearbyClear={geo.handleNearbyToggle}
                  availabilityEnabled={availabilityEnabled}
                  className="mb-4"
                />
              )}

              {/* Availability: degraded fallback banner (Stage-2 timed out) */}
              {degraded && (
                <p data-testid="availability-degraded" className="mb-4 rounded-xl bg-surface-tinted px-3 py-2 text-xs text-text-muted">
                  Доступность временно недоступна — показаны все мастера.
                </p>
              )}

              {/* Availability: truncation note — never present a capped set as exact */}
              {truncated && !degraded && rest.length > 0 && (
                <p data-testid="availability-truncated" className="mb-4 text-xs text-text-muted">
                  Показаны первые {totalCount}+ — уточните город или фильтры, чтобы сузить поиск.
                </p>
              )}

              {/* ── DESKTOP SPLIT VIEW (default desktop layout) ── */}
              {/* Airbnb/2GIS pattern: scrolling list column + sticky map, hover-
                  synced. Mobile keeps the grid↔map toggle (desktopSplit=false). */}
              {desktopSplit && !isLoading && rest.length > 0 && (
                <CatalogSplitView
                  masters={rest}
                  indexOffset={featured.length}
                  onMasterClick={(id, idx) => filters.handleSearchResultClick(id, idx)}
                  renderMap={({ activeMasterId, onMasterHover }) => (
                    <LazyCatalogMapView
                      bare
                      masters={mapMasters}
                      userLocation={filters.nearbyActive && filters.masterFilters.latitude != null && filters.masterFilters.longitude != null
                        ? { lat: filters.masterFilters.latitude, lng: filters.masterFilters.longitude }
                        : null}
                      cityName={cityName}
                      onMasterClick={(id, idx) => {
                        filters.handleSearchResultClick(id, idx)
                        const master = rest.find(m => m.id === id)
                        router.push(`/masters/${encodeURIComponent(master?.slug || id)}`)
                      }}
                      isLoading={false}
                      radiusKm={filters.masterFilters.radiusKm ? Number(filters.masterFilters.radiusKm) : undefined}
                      onRadiusChange={(km) => filters.handleFilterChange({ radiusKm: km })}
                      nearbyActive={filters.nearbyActive}
                      activeMasterId={activeMasterId}
                      onMasterHover={onMasterHover}
                    />
                  )}
                />
              )}

              {/* ── MAP VIEW ── */}
              {/* Карта города: tier-3 (другие города) на неё не попадают —
                  пины были бы вне вьюпорта и портили счётчик региона. */}
              {viewMode === 'map' && !isLoading && (
                <LazyCatalogMapView
                  masters={tieredMode ? rest.filter((m) => normalizeMatchTier(m.matchTier) <= 2) : rest}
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
                {availabilityMode ? (
                  /* Availability mode: a date is set, so an empty result means
                     "no free slots on this date" — not thin supply. Offer the
                     "next available date" escape hatch when we have a (valid) one. */
                  (() => {
                    const next = suggestedNextDate ? new Date(`${suggestedNextDate}T00:00:00`) : null
                    const nextValid = next && !Number.isNaN(next.getTime())
                    return (
                      <div className="py-16 text-center">
                        <p className="font-medium text-foreground">Нет свободных окон на выбранную дату</p>
                        {nextValid && (
                          <>
                            <p className="mt-1 text-sm text-text-muted">
                              Ближайшая дата с записью — {next.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}
                            </p>
                            <button
                              data-testid="availability-next-date"
                              onClick={() => filters.handleDateChange(suggestedNextDate)}
                              className="mt-4 rounded-full bg-primary px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-primary/90"
                            >
                              Показать ближайшую свободную дату
                            </button>
                          </>
                        )}
                        <div className="mt-4">
                          <button
                            onClick={filters.handleFilterReset}
                            className="text-sm font-medium text-text-muted transition-colors hover:text-primary hover:underline"
                          >
                            Сбросить фильтры
                          </button>
                        </div>
                      </div>
                    )
                  })()
                ) : (
                  <CatalogEmptyState
                    reason={filters.hasActiveFilters ? 'no_results' : 'no_supply'}
                    cityName={cityName}
                    query={filters.debouncedQuery || undefined}
                    onReset={filters.hasActiveFilters ? filters.handleFilterReset : undefined}
                    // Always wire the demand-capture CTA — a zero-supply city reached via a
                    // category/search link has hasActiveFilters=true, so gating notify on
                    // !hasActiveFilters hid the whole funnel from the users it targets (audit #4).
                    onNotify={() => setSupplyNotifyOpen(true)}
                    onBrowseAllCities={() => filters.handleCityChange('')}
                    // Applies the category + clears the failed free-text query
                    // (handleCategoryChange does both) — search recovers in one tap.
                    onPickSuggestion={filters.handleCategoryChange}
                    activeCategory={filters.urlFilters.category}
                  />
                )}
                </div>
              )}

              {/* ── Virtualized grid (grid mode only; desktop uses the split) ── */}
              {viewMode === 'grid' && !desktopSplit && !isLoading && rest.length > 0 && (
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
                                  <MasterCard master={master} index={globalIdx} linkSource="search" />
                                </div>
                              )
                            })}
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {(() => {
                        const categoryLabel = filters.masterFilters.category
                          ? getCategoryLabel(filters.masterFilters.category)
                          : ''
                        let offset = 0
                        return tierGroups.map((group, gi) => {
                          const groupStart = offset
                          offset += group.items.length
                          const divider = tieredMode ? tierDividerLabel(group.tier, categoryLabel) : null
                          return (
                            <div key={`tier-${group.tier}-${gi}`}>
                              {divider && (
                                <div data-testid="tier-divider" className="mb-5 flex items-center gap-3">
                                  <span className="text-sm font-medium text-text-muted">{divider}</span>
                                  <div aria-hidden className="h-px flex-1 bg-border-rest" />
                                </div>
                              )}
                              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                                {group.items.map((master, i) => {
                                  const globalIdx = featured.length + groupStart + i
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
                                      <MasterCard master={master} index={globalIdx} linkSource="search" />
                                    </div>
                                  )
                                })}
                              </div>
                            </div>
                          )
                        })
                      })()}
                    </div>
                  )}
                </>
              )}

              {/* ── Availability pagination ── */}
              {availabilityMode && !isLoading && totalPages > 1 && (
                <div data-testid="availability-pagination" className="mt-8 flex items-center justify-center gap-4">
                  <button
                    disabled={availPage === 0}
                    onClick={() => { setAvailPage((p) => Math.max(0, p - 1)); window.scrollTo({ top: 0 }) }}
                    className="rounded-full border border-border-interactive bg-card px-5 py-2.5 text-sm font-medium text-text-deep transition-colors hover:border-border-focus hover:bg-surface-tinted disabled:opacity-40"
                  >
                    Назад
                  </button>
                  <span className="text-sm text-text-muted">Стр. {availPage + 1} из {totalPages}</span>
                  <button
                    // Also stop at a short page: when truncated, `total` (hence
                    // totalPages) over-counts the reachable pages, so a partial
                    // page means there's nothing after it.
                    disabled={availPage + 1 >= totalPages || rest.length < AVAIL_PAGE_SIZE}
                    onClick={() => { setAvailPage((p) => p + 1); window.scrollTo({ top: 0 }) }}
                    className="rounded-full border border-border-interactive bg-card px-5 py-2.5 text-sm font-medium text-text-deep transition-colors hover:border-border-focus hover:bg-surface-tinted disabled:opacity-40"
                  >
                    Вперёд
                  </button>
                </div>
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
        {/* City-supply demand capture — opened from the empty-state funnel. Always
            mounted (governed by its own `open`) so a background refetch that briefly
            flips results off-zero can't unmount it mid-open and then remount it
            already-open. Persists demand via POST /public/city-waitlist. */}
        <WaitlistSheet
          mode="city-supply"
          open={supplyNotifyOpen}
          onOpenChange={setSupplyNotifyOpen}
          cityName={cityName}
          query={filters.debouncedQuery || undefined}
        />
      </div>
    </PullToRefreshWrapper>
  )
}
