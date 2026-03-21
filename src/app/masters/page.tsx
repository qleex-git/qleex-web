'use client'

import { useState, useMemo, useRef, useEffect, useCallback } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { Input } from '@/components/ui/input'
import { MasterCard, MasterCardSkeleton } from '@/components/shared/MasterCard'
import { SortChips } from '@/components/shared/SortChips'
import { FilterBar } from '@/components/shared/FilterBar'
import { PullToRefreshWrapper } from '@/components/shared/PullToRefreshWrapper'
import { ScrollToTopButton } from '@/components/shared/ScrollToTopButton'
import { useMastersList, type MasterFilters } from '@/hooks/useMasters'
import { useVirtualizedGrid } from '@/hooks/useVirtualizedGrid'
import { useDebounce } from '@/hooks/useDebounce'
import { useCityStore } from '@/stores/city'
import { Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { MasterSort, MasterProfileSummary, ServiceCategory } from '@/types/api'

function parseFiltersFromParams(params: URLSearchParams): {
  sort: MasterSort; category?: ServiceCategory; priceMin?: number; priceMax?: number
  minRating?: number; availableToday?: boolean
} {
  return {
    sort: (params.get('sort') as MasterSort) || 'DEFAULT',
    category: (params.get('category') as ServiceCategory) || undefined,
    priceMin: params.get('priceMin') ? Number(params.get('priceMin')) : undefined,
    priceMax: params.get('priceMax') ? Number(params.get('priceMax')) : undefined,
    minRating: params.get('minRating') ? Number(params.get('minRating')) : undefined,
    availableToday: params.get('availableToday') === 'true' || undefined,
  }
}

export default function MastersPage() {
  const { selectedCity } = useCityStore()
  const searchParams = useSearchParams()
  const router = useRouter()
  const [query, setQuery] = useState(searchParams.get('q') ?? '')
  const debouncedQuery = useDebounce(query.trim(), 300)
  const [isStuck, setIsStuck] = useState(false)
  const sentinelRef = useRef<HTMLDivElement>(null)

  const urlFilters = parseFiltersFromParams(searchParams)
  const sort = urlFilters.sort

  const masterFilters: MasterFilters = {
    city: selectedCity.name,
    q: debouncedQuery || undefined,
    sort,
    category: urlFilters.category,
    priceMin: urlFilters.priceMin,
    priceMax: urlFilters.priceMax,
    minRating: urlFilters.minRating,
    availableToday: urlFilters.availableToday,
  }

  const { data: masters, isLoading, error, refetch } = useMastersList(masterFilters)

  const hasActiveFilters = !!(urlFilters.category || urlFilters.priceMin != null || urlFilters.priceMax != null || urlFilters.minRating != null || urlFilters.availableToday)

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

  function resetFilters() {
    setQuery('')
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

  // Sticky search shadow via IntersectionObserver
  useEffect(() => {
    const el = sentinelRef.current
    if (!el) return
    const io = new IntersectionObserver(
      ([entry]) => { setIsStuck(!entry.isIntersecting) },
      { threshold: [1], rootMargin: '-1px 0px 0px 0px' }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <PullToRefreshWrapper onRefresh={async () => { await refetch() }} page="masters">
    <div className="mx-auto max-w-lg md:max-w-2xl lg:max-w-4xl px-4 pt-4">
      <h1 data-testid="masters-heading" className="text-xl font-bold mb-3">
        Мастера · {selectedCity.name}
      </h1>

      {/* Sentinel for sticky shadow detection */}
      <div ref={sentinelRef} className="h-px" />

      {/* Sticky search + sort */}
      <div data-testid="masters-sticky-search" className={cn(
        'sticky top-0 z-10 bg-background/95 backdrop-blur pb-3 -mx-4 px-4 transition-shadow',
        isStuck && 'shadow-sm'
      )}>
        {/* Search */}
        <div className="relative mb-3">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            data-testid="masters-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по имени или услуге"
            className="pl-9 rounded-2xl"
          />
        </div>

        {/* Sort */}
        <SortChips value={sort} onChange={handleSortChange} />

        {/* Filters */}
        <div className="mt-2">
          <FilterBar filters={masterFilters} onChange={handleFilterChange} />
        </div>
      </div>

      {/* List */}
      <div className="pb-4 space-y-4 pt-3 cv-auto">
        {isLoading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {Array.from({ length: 6 }).map((_, i) => <MasterCardSkeleton key={i} />)}
          </div>
        )}

        {error && (
          <div data-testid="masters-error" className="text-center py-12 text-muted-foreground">
            <p>Не удалось загрузить мастеров</p>
            <p className="text-sm mt-1">Проверьте соединение и попробуйте снова</p>
          </div>
        )}

        {!isLoading && !error && featured.length === 0 && rest.length === 0 && (
          <div data-testid="masters-empty" className="text-center py-12 text-muted-foreground">
            {query || hasActiveFilters ? (
              <>
                <p>Мастера не найдены. Попробуйте изменить фильтры</p>
                <button
                  type="button"
                  data-testid="reset-filters"
                  onClick={resetFilters}
                  className="mt-2 text-sm text-primary font-medium hover:underline"
                >
                  Сбросить фильтры
                </button>
              </>
            ) : (
              'В этом городе пока нет мастеров'
            )}
          </div>
        )}

        {/* Featured section */}
        {featured.length > 0 && (
          <>
            <p className="text-sm font-semibold text-muted-foreground">Рекомендуемые</p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {featured.map((master, i) => (
                <MasterCard key={master.id} master={master} featured index={i} />
              ))}
            </div>
          </>
        )}

        {/* All masters section */}
        {rest.length > 0 && (
          <>
            {featured.length > 0 && (
              <p className="text-sm font-semibold text-muted-foreground">Все мастера</p>
            )}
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
                      {rowItems.map((master, ci) => (
                        <MasterCard
                          key={master.id}
                          master={master}
                          index={featured.length + vRow.index * grid.columnCount + ci}
                        />
                      ))}
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {rest.map((master, i) => (
                  <MasterCard key={master.id} master={master} index={featured.length + i} />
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
