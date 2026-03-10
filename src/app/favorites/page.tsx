'use client'

import { useState, useEffect, useRef, useMemo } from 'react'
import Link from 'next/link'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useFavoritesListEnriched } from '@/hooks/useFavorites'
import { useBookings } from '@/hooks/useBookings'
import { MasterCard, MasterCardSkeleton } from '@/components/shared/MasterCard'
import { FavoriteMasterCard } from '@/components/shared/FavoriteMasterCard'
import { Button } from '@/components/ui/button'
import { Heart, Search } from 'lucide-react'
import { track } from '@/lib/analytics'
import { PullToRefreshWrapper } from '@/components/shared/PullToRefreshWrapper'
import { cn } from '@/lib/utils'
import type { FavoriteMasterCard as FavoriteMasterCardType, MasterProfileSummary } from '@/types/api'

type SortBy = 'added' | 'visited'

function sortCards(cards: FavoriteMasterCardType[], sortBy: SortBy): FavoriteMasterCardType[] {
  return [...cards].sort((a, b) => {
    if (sortBy === 'visited') {
      const aTime = a.lastBookedAt ? new Date(a.lastBookedAt).getTime() : 0
      const bTime = b.lastBookedAt ? new Date(b.lastBookedAt).getTime() : 0
      return bTime - aTime
    }
    return new Date(b.favoritedAt).getTime() - new Date(a.favoritedAt).getTime()
  })
}

export default function FavoritesPage() {
  const isReady = useRequireAuth()
  const { data: favorites, isLoading, refetch } = useFavoritesListEnriched()
  const { data: bookings } = useBookings(isReady)
  const [sortBy, setSortBy] = useState<SortBy>('added')
  const trackedRef = useRef(false)

  useEffect(() => {
    if (favorites && !trackedRef.current) {
      trackedRef.current = true
      track('favorites_page_viewed', { count: favorites.length })
    }
  }, [favorites])

  const sorted = useMemo(
    () => favorites ? sortCards(favorites, sortBy) : [],
    [favorites, sortBy],
  )

  // Anti-empty-state: recently visited masters from booking history
  const recentMasters = useMemo(() => {
    if (!bookings || (favorites && favorites.length > 0)) return []
    const seen = new Set<string>()
    const result: MasterProfileSummary[] = []
    for (const b of bookings) {
      if (b.status !== 'COMPLETED' || !b.master) continue
      if (seen.has(b.master.id)) continue
      seen.add(b.master.id)
      result.push({
        id: b.master.id,
        displayName: b.masterName,
        avatarUrl: b.master.avatarUrl,
        city: b.master.city ?? '',
        services: [],
        reviewCount: 0,
        premium: false,
        featured: false,
        badges: b.master.badges ?? [],
      } as MasterProfileSummary)
      if (result.length >= 4) break
    }
    return result
  }, [bookings, favorites])

  if (!isReady) return null

  return (
    <PullToRefreshWrapper onRefresh={async () => { await refetch() }} page="favorites">
    <div className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="text-xl font-bold mb-4">Избранное</h1>

      {isLoading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <MasterCardSkeleton key={i} />
          ))}
        </div>
      )}

      {!isLoading && (!favorites || favorites.length === 0) && (
        <>
          <div data-testid="favorites-empty" className="flex flex-col items-center justify-center py-16 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted mb-4">
              <Heart size={28} className="text-muted-foreground" />
            </div>
            <p className="text-muted-foreground mb-4">
              Сохраняйте мастеров, чтобы быстро записываться снова
            </p>
            <Button asChild className="rounded-xl">
              <Link href="/masters">
                <Search size={16} className="mr-2" />
                Найти мастера
              </Link>
            </Button>
          </div>

          {recentMasters.length > 0 && (
            <div className="mt-8">
              <h2 className="text-sm font-semibold text-muted-foreground mb-3">
                Мастера, к которым вы записывались
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {recentMasters.map((master) => (
                  <MasterCard key={master.id} master={master} />
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {!isLoading && favorites && favorites.length > 0 && (
        <>
          {/* Sort toggle */}
          <div className="flex gap-1 rounded-xl bg-muted p-1 mb-4">
            <button
              onClick={() => { setSortBy('added'); track('favorites_sort_changed', { sortBy: 'added' }) }}
              className={cn(
                'flex-1 rounded-lg py-1.5 text-sm font-medium transition-colors',
                sortBy === 'added'
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              Недавно добавленные
            </button>
            <button
              onClick={() => { setSortBy('visited'); track('favorites_sort_changed', { sortBy: 'visited' }) }}
              className={cn(
                'flex-1 rounded-lg py-1.5 text-sm font-medium transition-colors',
                sortBy === 'visited'
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              Недавно посещали
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {sorted.map((card, i) => (
              <FavoriteMasterCard key={card.master.id} card={card} index={i} />
            ))}
          </div>
        </>
      )}
    </div>
    </PullToRefreshWrapper>
  )
}
