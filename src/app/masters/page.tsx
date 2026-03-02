'use client'

import { useState, useMemo, useRef, useEffect } from 'react'
import { Input } from '@/components/ui/input'
import { MasterCard, MasterCardSkeleton } from '@/components/shared/MasterCard'
import { SortChips } from '@/components/shared/SortChips'
import { useMastersList } from '@/hooks/useMasters'
import { useDebounce } from '@/hooks/useDebounce'
import { useCityStore } from '@/stores/city'
import { Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { MasterSort } from '@/types/api'

export default function MastersPage() {
  const { selectedCity } = useCityStore()
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<MasterSort>('DEFAULT')
  const debouncedQuery = useDebounce(query.trim(), 300)
  const [isStuck, setIsStuck] = useState(false)
  const sentinelRef = useRef<HTMLDivElement>(null)

  const { data: masters, isLoading, error } = useMastersList(
    selectedCity.name,
    debouncedQuery || undefined,
    sort,
  )

  const featured = useMemo(
    () => (!debouncedQuery && masters ? masters.filter((m) => m.featured) : []),
    [masters, debouncedQuery],
  )

  const rest = useMemo(
    () => (masters ? (debouncedQuery ? masters : masters.filter((m) => !m.featured)) : []),
    [masters, debouncedQuery],
  )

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
        <SortChips value={sort} onChange={setSort} />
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
            {query
              ? 'Мастера не найдены. Попробуйте другой запрос.'
              : 'В этом городе пока нет мастеров'}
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
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {rest.map((master, i) => (
                <MasterCard key={master.id} master={master} index={featured.length + i} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
