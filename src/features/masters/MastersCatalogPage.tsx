'use client'

import { useState, useMemo, useRef, useEffect, useCallback } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { useMastersList, normalizeFilters, type MasterFilters } from '@/hooks/useMasters'
import { useVirtualizedGrid } from '@/hooks/useVirtualizedGrid'
import { useDebounce } from '@/hooks/useDebounce'
import { useCityStore } from '@/stores/city'
import { usePermission } from '@/hooks/usePermission'
import { LocationPrePrompt } from '@/components/permissions/LocationPrePrompt'
import { PullToRefreshWrapper } from '@/components/shared/PullToRefreshWrapper'
import { ScrollToTopButton } from '@/components/shared/ScrollToTopButton'
import { cn } from '@/lib/utils'
import { track } from '@/lib/analytics'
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
import type { MasterSort, MasterProfileSummary, ServiceCategory } from '@/types/api'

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

/* ── URL ↔ Filter sync ─────────────────────────────────────────── */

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

/* ── Component ─────────────────────────────────────────────────── */

export function MastersCatalogPage({ initialQuery, initialData }: Props) {
  const queryClient = useQueryClient()
  const { selectedCity } = useCityStore()
  const searchParams = useSearchParams()
  const router = useRouter()
  const isDesktop = useMediaQuery('(min-width: 768px)')

  /* ── Local state ── */
  const [query, setQuery] = useState(searchParams.get('q') ?? '')
  const debouncedQuery = useDebounce(query.trim(), 300)
  // TODO: Enable map view when implemented
  const viewMode = 'grid' as const
  const [showGeoPrompt, setShowGeoPrompt] = useState(false)
  const [geoError, setGeoError] = useState<string | null>(null)
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  const geoPermission = usePermission('geolocation')
  const prevSortRef = useRef<MasterSort>('DEFAULT')

  /* ── URL → filters ── */
  const urlFilters = parseFiltersFromParams(searchParams)
  const nearbyActive = urlFilters.latitude != null && urlFilters.longitude != null
  const activeFilterCount = countActiveFilters(urlFilters)

  const masterFilters: MasterFilters = {
    city: selectedCity.name,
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

  /* ── SSR cache seeding ── */
  const seededRef = useRef(false)
  useEffect(() => {
    if (seededRef.current || !initialData) return
    // Use selectedCity.name (client store) as the city key so the seeded cache
    // matches the live query key. Falls back to initialQuery.city for first render.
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
  const { data: masters, isLoading, error, refetch } = useMastersList(masterFilters)

  const featured = useMemo(
    () => (!debouncedQuery && masters ? masters.filter(m => m.featured) : []),
    [masters, debouncedQuery],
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
    // Only update the keys that were actually changed (partial update)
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
    setGeoError(null)
    router.replace('?', { scroll: false })
  }, [router])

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
      const restoredSort = prevSortRef.current
      updateUrl({
        latitude: undefined,
        longitude: undefined,
        radiusKm: undefined,
        sort: restoredSort !== 'DISTANCE' ? restoredSort : undefined,
      })
      setGeoError(null)
    } else {
      if (!navigator.geolocation) {
        setGeoError('Геолокация не поддерживается')
        return
      }
      prevSortRef.current = urlFilters.sort !== 'DISTANCE' ? urlFilters.sort : 'DEFAULT'

      if (geoPermission.isGranted) {
        navigator.geolocation.getCurrentPosition(
          (pos) => applyGeoLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
          () => setGeoError('Не удалось определить местоположение'),
          { enableHighAccuracy: false, timeout: 10000 },
        )
      } else if (geoPermission.isDenied) {
        setGeoError('Геолокация отключена. Включите в настройках браузера.')
      } else {
        setShowGeoPrompt(true)
      }
    }
  }, [nearbyActive, urlFilters.sort, updateUrl, geoPermission, applyGeoLocation])

  /* ── Search analytics ── */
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

  /* ── Escape key for filter panel ── */
  useEffect(() => {
    if (!mobileFiltersOpen) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setMobileFiltersOpen(false) }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [mobileFiltersOpen])

  /* ── Computed ── */
  const hasActiveFilters = activeFilterCount > 0 || !!debouncedQuery
  const totalCount = masters?.length ?? 0

  /* ── Filter content (rendered inside popover sheet) ── */
  const filterContent = (
    <CatalogFilters
      filters={masterFilters}
      onChange={handleFilterChange}
      onReset={handleFilterReset}
      hasGeo={geoPermission.isSupported}
      onNearbyToggle={handleNearbyToggle}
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
            searchQuery={query}
            onSearchChange={setQuery}
            onSearch={handleSearch}
            viewMode={viewMode}
            onViewModeToggle={() => { /* TODO: map view */ }}
            activeCategory={urlFilters.category}
            onCategoryChange={handleCategoryChange}
          />
        </div>

        {/* ═══ FEATURED RAIL ═══ */}
        {featured.length > 0 && (
          <div className="relative z-10 mx-auto max-w-screen-2xl px-5 sm:px-8 lg:px-12">
            <FeaturedSection
              masters={featured}
              onTapMaster={(id) => {
                const idx = featured.findIndex(m => m.id === id)
                handleSearchResultClick(id, idx)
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
              {activeFilterCount > 0 && (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/25 text-[10px] font-bold">
                  {activeFilterCount}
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
                            {(geoPermission.isSupported ? [...SORT_OPTIONS, GEO_SORT] : SORT_OPTIONS).map((opt) => (
                              <button
                                key={opt.value}
                                onClick={() => handleFilterChange({ sort: opt.value })}
                                className={cn(
                                  'flex items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-medium transition-all duration-200',
                                  (masterFilters.sort ?? 'DEFAULT') === opt.value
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
                              const isActive = masterFilters.category === cat.value
                              return (
                                <button
                                  key={cat.value}
                                  onClick={() => handleFilterChange({ category: isActive ? undefined : cat.value })}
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
                                  value={masterFilters.priceMin ?? ''}
                                  onChange={(e) => handleFilterChange({ priceMin: e.target.value ? Number(e.target.value) : undefined })}
                                  className="h-10 w-full rounded-xl border border-border-interactive bg-surface-base px-3 text-[14px] font-medium text-foreground outline-none transition-all focus:border-border-focus focus:shadow-[0_0_0_3px_rgba(var(--raw-violet-rgb),0.06)] placeholder:text-text-placeholder"
                                />
                              </div>
                              <span className="mt-5 text-text-muted">—</span>
                              <div className="flex-1">
                                <label className="mb-1 block text-[11px] text-text-muted">до</label>
                                <input
                                  type="number" min={0} placeholder="∞"
                                  value={masterFilters.priceMax ?? ''}
                                  onChange={(e) => handleFilterChange({ priceMax: e.target.value ? Number(e.target.value) : undefined })}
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
                                onClick={() => handleFilterChange({ minRating: masterFilters.minRating ? undefined : 4 })}
                                className={cn(
                                  'flex items-center gap-1.5 rounded-full border px-3.5 py-2.5 text-[13px] font-medium transition-all duration-200',
                                  masterFilters.minRating
                                    ? 'border-border-gold bg-surface-gold text-text-gold'
                                    : 'border-border-interactive bg-white text-text-secondary hover:border-border-focus hover:bg-surface-tinted',
                                )}
                              >
                                4+
                                <svg width="12" height="12" viewBox="0 0 14 14" className="fill-accent"><path d="M7 1.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6L7 9.7l-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L7 1.5z" /></svg>
                              </button>
                              <button
                                onClick={() => handleFilterChange({ availableToday: masterFilters.availableToday ? undefined : true })}
                                className={cn(
                                  'rounded-full border px-3.5 py-2.5 text-[13px] font-medium transition-all duration-200',
                                  masterFilters.availableToday
                                    ? 'border-border-focus bg-surface-tinted text-primary'
                                    : 'border-border-interactive bg-white text-text-secondary hover:border-border-focus hover:bg-surface-tinted',
                                )}
                              >
                                Сегодня
                              </button>
                              {geoPermission.isSupported && (
                                <button
                                  onClick={handleNearbyToggle}
                                  className={cn(
                                    'flex items-center gap-1.5 rounded-full border px-3.5 py-2.5 text-[13px] font-medium transition-all duration-200',
                                    nearbyActive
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
                          onClick={() => { handleFilterReset(); setMobileFiltersOpen(false) }}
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
              {/* Spacer before grid */}
              <div className="mb-6" />

              {/* Geo status */}
              {geoError && (
                <p data-testid="geo-error" className="mb-4 text-xs text-state-error">{geoError}</p>
              )}
              {nearbyActive && !geoError && (
                <p data-testid="geo-active" className="mb-4 flex items-center gap-1 text-xs text-text-muted">
                  <MapPin size={11} /> Используется ваше местоположение
                </p>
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
                  reason={hasActiveFilters ? 'no_results' : 'no_supply'}
                  cityName={selectedCity.name}
                  onReset={hasActiveFilters ? handleFilterReset : undefined}
                  onBrowseAll={() => {
                    setQuery('')
                    router.replace('?', { scroll: false })
                  }}
                />
                </div>
              )}

              {/* ── Virtualized grid ── */}
              {!isLoading && rest.length > 0 && (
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
                                <div key={master.id} onClick={() => handleSearchResultClick(master.id, globalIdx)}>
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
                          <div key={master.id} onClick={() => handleSearchResultClick(master.id, globalIdx)}>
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
          open={showGeoPrompt}
          onOpenChange={setShowGeoPrompt}
          onLocationGranted={applyGeoLocation}
          onDismiss={() => setGeoError(null)}
        />
        <ScrollToTopButton page="masters" />
      </div>
    </PullToRefreshWrapper>
  )
}
