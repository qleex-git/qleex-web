'use client'

import { useState, useMemo, useRef, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { useMastersList, normalizeFilters, type MasterFilters } from '@/hooks/useMasters'
import { useVirtualizedGrid } from '@/hooks/useVirtualizedGrid'
import { useCityStore } from '@/stores/city'
import { useCatalogFilters } from '@/hooks/useCatalogFilters'
import { useCatalogGeo } from '@/hooks/useCatalogGeo'
import { LocationPrePrompt } from '@/components/permissions/LocationPrePrompt'
import { PullToRefreshWrapper } from '@/components/shared/PullToRefreshWrapper'
import { ScrollToTopButton } from '@/components/shared/ScrollToTopButton'
import { cn } from '@/lib/utils'
import { SlidersHorizontal, MapPin, X } from 'lucide-react'
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { SORT_OPTIONS, GEO_SORT, CATEGORY_OPTIONS } from '@/features/masters/constants'
import { pluralMasters } from '@/features/masters/constants'
import { CatalogHero } from './sections/CatalogHero'
import { CatalogFilters } from './sections/CatalogFilters'
import { MasterCard, MasterCardSkeleton } from '@/components/shared/MasterCard'
import { FeaturedSection } from './sections/FeaturedSection'
import { CatalogEmptyState } from './sections/CatalogEmptyState'
import { FooterSection } from '@/features/home/sections/FooterSection'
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
  const { selectedCity } = useCityStore()
  const router = useRouter()
  const isDesktop = useMediaQuery('(min-width: 768px)')

  /* ── Filters hook ── */
  const filters = useCatalogFilters({ cityName: selectedCity.name })
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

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
    const cityForSeed = selectedCity.name || initialQuery.city
    const serverFilters: MasterFilters = {
      city: cityForSeed,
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
      <div className="relative min-h-screen overflow-hidden">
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
            cityName={selectedCity.name}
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
                router.push(`/masters/${master?.slug || id}`)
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
            {isDesktop && mobileFiltersOpen && (
              <>
                <style dangerouslySetInnerHTML={{ __html: `
                  @keyframes vanitySlideUp {
                    from { transform: translateY(100%); opacity: 0.8; }
                    to   { transform: translateY(0);    opacity: 1; }
                  }
                  @keyframes vanityOverlayIn {
                    from { opacity: 0; }
                    to   { opacity: 1; }
                  }
                `}} />
                <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Фильтры">
                  {/* Overlay */}
                  <div
                    className="absolute inset-0"
                    style={{
                      background: 'linear-gradient(180deg, rgba(var(--raw-violet-rgb), 0.08) 0%, rgba(0,0,0,0.45) 100%)',
                      backdropFilter: 'blur(4px)',
                      animation: 'vanityOverlayIn 0.3s ease-out',
                    }}
                    onClick={() => setMobileFiltersOpen(false)}
                  />

                  {/* Rising panel */}
                  <div
                    className="absolute inset-x-0 bottom-0 mx-auto max-w-5xl"
                    style={{ animation: 'vanitySlideUp 0.45s cubic-bezier(0.16, 1, 0.3, 1)' }}
                  >
                    {/* Gold handle */}
                    <div className="flex justify-center pb-1">
                      <div
                        className="h-[3px] w-24 rounded-full"
                        style={{ background: 'linear-gradient(90deg, transparent 0%, var(--raw-gold) 30%, var(--raw-gold) 70%, transparent 100%)' }}
                      />
                    </div>

                    <div
                      className="overflow-hidden rounded-t-[28px] border-x border-t border-white/40"
                      style={{
                        background: 'linear-gradient(180deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.93) 100%)',
                        backdropFilter: 'blur(40px) saturate(1.4)',
                        boxShadow: '0 -20px 80px -12px rgba(var(--raw-violet-rgb), 0.15), 0 -4px 24px -8px rgba(0,0,0,0.08)',
                      }}
                    >
                      {/* Top glow */}
                      <div
                        className="pointer-events-none absolute inset-x-0 top-0 h-32 rounded-t-[28px] opacity-60"
                        style={{ background: 'radial-gradient(ellipse 80% 100% at 50% 0%, rgba(var(--raw-violet-rgb), 0.06) 0%, transparent 70%)' }}
                      />

                      {/* Header */}
                      <div className="relative flex items-end justify-between px-10 pb-6 pt-7">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-text-muted">Каталог мастеров</p>
                          <h2 className="mt-1 font-display text-[26px] font-semibold leading-none text-foreground">Фильтры</h2>
                        </div>
                        <button
                          onClick={() => setMobileFiltersOpen(false)}
                          className="flex h-9 w-9 items-center justify-center rounded-xl border border-border-interactive bg-white/80 text-text-muted transition-all duration-200 hover:border-border-focus hover:bg-surface-tinted hover:text-text-deep"
                          aria-label="Закрыть"
                        >
                          <X size={16} />
                        </button>
                      </div>

                      {/* Gold divider */}
                      <div className="flex items-center gap-4 px-10">
                        <div className="h-px flex-1" style={{ background: 'linear-gradient(90deg, rgba(var(--raw-gold-rgb), 0.35), rgba(var(--raw-gold-rgb), 0.08) 80%, transparent)' }} />
                        <div className="h-1 w-1 rounded-full" style={{ background: 'rgba(var(--raw-gold-rgb), 0.5)' }} />
                        <div className="h-px flex-1" style={{ background: 'linear-gradient(270deg, rgba(var(--raw-gold-rgb), 0.35), rgba(var(--raw-gold-rgb), 0.08) 80%, transparent)' }} />
                      </div>

                      {/* 3-Column filter grid */}
                      <div className="relative grid grid-cols-[200px_1fr_240px] gap-8 px-10 py-7">
                        {/* Column 1 — Sort */}
                        <div>
                          <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-muted">Сортировка</p>
                          <div className="flex flex-col gap-0.5">
                            {(geo.geoPermission.isSupported ? [...SORT_OPTIONS, GEO_SORT] : SORT_OPTIONS).map((opt) => (
                              <button
                                key={opt.value}
                                onClick={() => filters.handleFilterChange({ sort: opt.value })}
                                className={cn(
                                  'flex items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-medium transition-all duration-200',
                                  (filters.masterFilters.sort ?? 'DEFAULT') === opt.value
                                    ? 'bg-primary text-white'
                                    : 'text-text-secondary hover:bg-surface-tinted hover:text-foreground',
                                )}
                              >
                                {opt.value === 'DISTANCE' && <MapPin size={13} />}
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Column 2 — Category */}
                        <div>
                          <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-muted">Категория</p>
                          <div className="flex flex-wrap gap-2">
                            {CATEGORY_OPTIONS.filter(c => c.value !== 'OTHER').map((cat) => {
                              const isActive = filters.masterFilters.category === cat.value
                              return (
                                <button
                                  key={cat.value}
                                  onClick={() => filters.handleFilterChange({ category: isActive ? undefined : cat.value })}
                                  className={cn(
                                    'rounded-full border px-3.5 py-2.5 text-[13px] font-medium transition-all duration-200',
                                    isActive
                                      ? 'border-border-focus bg-surface-tinted text-primary'
                                      : 'border-border-interactive bg-white text-text-deep hover:border-border-focus hover:bg-surface-tinted hover:shadow-sm',
                                  )}
                                >
                                  {cat.label}
                                </button>
                              )
                            })}
                          </div>
                        </div>

                        {/* Column 3 — Price + Quick */}
                        <div className="space-y-5">
                          <div>
                            <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-muted">Цена</p>
                            <div className="flex items-center gap-2">
                              <div className="flex-1">
                                <label className="mb-1 block text-[11px] text-text-muted">от</label>
                                <input
                                  type="number" min={0} placeholder="0"
                                  value={filters.masterFilters.priceMin ?? ''}
                                  onChange={(e) => filters.handleFilterChange({ priceMin: e.target.value ? Number(e.target.value) : undefined })}
                                  className="h-10 w-full rounded-xl border border-border-interactive bg-surface-base px-3 text-[14px] font-medium text-foreground outline-none transition-all focus:border-border-focus focus:shadow-[0_0_0_3px_rgba(var(--raw-violet-rgb),0.06)] placeholder:text-text-placeholder"
                                />
                              </div>
                              <span className="mt-5 text-text-muted">—</span>
                              <div className="flex-1">
                                <label className="mb-1 block text-[11px] text-text-muted">до</label>
                                <input
                                  type="number" min={0} placeholder="∞"
                                  value={filters.masterFilters.priceMax ?? ''}
                                  onChange={(e) => filters.handleFilterChange({ priceMax: e.target.value ? Number(e.target.value) : undefined })}
                                  className="h-10 w-full rounded-xl border border-border-interactive bg-surface-base px-3 text-[14px] font-medium text-foreground outline-none transition-all focus:border-border-focus focus:shadow-[0_0_0_3px_rgba(var(--raw-violet-rgb),0.06)] placeholder:text-text-placeholder"
                                />
                              </div>
                              <span className="mt-5 text-[13px] text-text-muted">₽</span>
                            </div>
                          </div>
                          <div className="border-t border-border-rest pt-4">
                            <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-muted">Быстрые фильтры</p>
                            <div className="flex flex-wrap gap-2">
                              <button
                                onClick={() => filters.handleFilterChange({ minRating: filters.masterFilters.minRating ? undefined : 4 })}
                                className={cn(
                                  'flex items-center gap-1.5 rounded-full border px-3.5 py-2.5 text-[13px] font-medium transition-all duration-200',
                                  filters.masterFilters.minRating
                                    ? 'border-border-gold bg-surface-gold text-text-gold'
                                    : 'border-border-interactive bg-white text-text-secondary hover:border-border-focus hover:bg-surface-tinted',
                                )}
                              >
                                4+
                                <svg width="12" height="12" viewBox="0 0 14 14" className="fill-accent"><path d="M7 1.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6L7 9.7l-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L7 1.5z" /></svg>
                              </button>
                              <button
                                onClick={() => filters.handleFilterChange({ availableToday: filters.masterFilters.availableToday ? undefined : true })}
                                className={cn(
                                  'rounded-full border px-3.5 py-2.5 text-[13px] font-medium transition-all duration-200',
                                  filters.masterFilters.availableToday
                                    ? 'border-border-focus bg-surface-tinted text-primary'
                                    : 'border-border-interactive bg-white text-text-secondary hover:border-border-focus hover:bg-surface-tinted',
                                )}
                              >
                                Сегодня
                              </button>
                              {geo.geoPermission.isSupported && (
                                <button
                                  onClick={geo.handleNearbyToggle}
                                  className={cn(
                                    'flex items-center gap-1.5 rounded-full border px-3.5 py-2.5 text-[13px] font-medium transition-all duration-200',
                                    filters.nearbyActive
                                      ? 'border-border-focus bg-surface-tinted text-primary'
                                      : 'border-border-interactive bg-white text-text-secondary hover:border-border-focus hover:bg-surface-tinted',
                                  )}
                                >
                                  <MapPin size={13} />
                                  Поблизости
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Footer */}
                      <div className="flex items-center justify-between border-t px-10 py-5" style={{ borderColor: 'rgba(var(--raw-violet-rgb), 0.06)' }}>
                        <button
                          onClick={() => { filters.handleFilterReset(); setMobileFiltersOpen(false) }}
                          className="text-[13px] font-medium text-text-muted transition-colors hover:text-primary hover:underline"
                        >
                          Сбросить фильтры
                        </button>
                        <button
                          onClick={() => setMobileFiltersOpen(false)}
                          className={cn(
                            'group relative overflow-hidden rounded-2xl px-10 py-3.5 text-[15px] font-bold text-white',
                            'transition-all duration-300',
                            'hover:shadow-[0_8px_32px_rgba(var(--raw-violet-rgb),0.35)]',
                            'active:scale-[0.98]',
                          )}
                          style={{ background: 'linear-gradient(135deg, var(--raw-violet) 0%, color-mix(in srgb, var(--raw-violet), var(--raw-gold) 12%) 100%)' }}
                        >
                          <div className="absolute inset-0 translate-x-[-100%] bg-gradient-to-r from-transparent via-white/[0.08] to-transparent transition-transform duration-700 group-hover:translate-x-[100%]" />
                          <span className="relative">Показать результаты</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </>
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
                  cityName={selectedCity.name}
                  onMasterClick={(id, idx) => {
                    filters.handleSearchResultClick(id, idx)
                    const master = rest.find(m => m.id === id)
                    router.push(`/masters/${master?.slug || id}`)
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
                  cityName={selectedCity.name}
                  onReset={filters.hasActiveFilters ? filters.handleFilterReset : undefined}
                  onBrowseAll={() => {
                    filters.setQuery('')
                    router.replace('?', { scroll: false })
                  }}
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
                          <div key={master.id} onClick={() => filters.handleSearchResultClick(master.id, globalIdx)}>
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
