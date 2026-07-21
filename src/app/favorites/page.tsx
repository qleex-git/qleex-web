'use client'

import { useState, useEffect, useRef, useMemo } from 'react'
import Link from 'next/link'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useFavoritesListEnriched } from '@/hooks/useFavorites'
import { useBookings } from '@/hooks/useBookings'
import { MasterCard, MasterCardSkeleton } from '@/components/shared/MasterCard'
import { FavoriteMasterCard } from '@/components/shared/FavoriteMasterCard'
import { Heart, Search } from 'lucide-react'
import { track } from '@/lib/analytics'
import { PullToRefreshWrapper } from '@/components/shared/PullToRefreshWrapper'
import { EmptyState } from '@/components/shared/EmptyState'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'
import { GuestFavoritesView } from './GuestFavoritesView'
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

/**
 * Favourites is no longer an authenticated-only page.
 *
 * A visitor's picks live on their device until they sign in, so `/favorites`
 * has to be reachable while anonymous — otherwise the guest store would be
 * write-only. The split is at the component boundary (not with a conditional
 * hook) because the two views have genuinely different data sources: the
 * account view fetches the enriched, booking-aware cards and keeps the auth
 * guard; the guest view resolves public profiles for the ids on the device.
 *
 * `isAuthenticated` is the same optimistic flag `useFavoriteIds` /
 * `useToggleFavorite` route on, so the page and its hearts can never disagree
 * about which store they are reading. The `hydrated` gate prevents a signed-in
 * user from seeing a flash of the guest view before the persisted auth state
 * is rehydrated.
 */
export default function FavoritesPage() {
  const hydrated = useAuthStore((s) => s.hydrated)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)

  if (!hydrated) return null
  if (!isAuthenticated) return <GuestFavoritesView />
  return <AuthedFavoritesView />
}

function AuthedFavoritesView() {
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

  const [query, setQuery] = useState('')

  const sorted = useMemo(
    () => favorites ? sortCards(favorites, sortBy) : [],
    [favorites, sortBy],
  )

  // Name search — surfaced only once the list is long enough to warrant it.
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return sorted
    return sorted.filter((c) => c.master.displayName.toLowerCase().includes(q))
  }, [sorted, query])
  const showSearch = (favorites?.length ?? 0) >= 5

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
        featured: false,
        badges: b.master.badges ?? [],
        onVacation: false,
        favoritesCount: 0, bookingsLast30d: 0, profileType: 'INDIVIDUAL',
        precisionLevel: 'NONE',
        availableSlotsPreview: [],
        portfolioPreview: [],
      } as MasterProfileSummary)
      if (result.length >= 4) break
    }
    return result
  }, [bookings, favorites])

  if (!isReady) return null

  return (
    <PullToRefreshWrapper onRefresh={async () => { await refetch() }} page="favorites">
      <div className="mx-auto max-w-7xl px-5 pt-8 pb-8 sm:px-8">

        {/* Ambient gradient */}
        <div
          className="pointer-events-none fixed inset-x-0 top-0 h-64 -z-10"
          style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(var(--q-primary-rgb),0.08) 0%, transparent 70%)' }}
        />

        <h1 className="font-display text-2xl font-semibold text-foreground sm:text-3xl">
          Избранное
        </h1>

        {/* Loading */}
        {isLoading && (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <MasterCardSkeleton key={i} />
            ))}
          </div>
        )}

        {/* Empty */}
        {!isLoading && (!favorites || favorites.length === 0) && (
          <>
            <EmptyState
              data-testid="favorites-empty"
              className="justify-center py-20"
              page="favorites"
              icon={<Heart size={28} className="text-primary" />}
              iconClassName="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-surface-tinted"
              title="В избранном пока пусто"
              titleClassName="font-display text-lg font-semibold text-foreground"
              description="Сохраняйте мастеров, чтобы записаться к ним в один клик"
              descriptionClassName="mt-2 max-w-xs text-sm text-text-muted"
              actions={
                <Link
                  href="/masters"
                  onClick={() => track('empty_state_cta_clicked', { page: 'favorites', action: 'Найти мастера' })}
                  className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-bold text-white shadow-[var(--shadow-brand-sm)] transition-all duration-200 hover:bg-primary/90 hover:scale-[1.03] active:scale-[0.98]"
                >
                  <Search size={16} />
                  Найти мастера
                </Link>
              }
            />

            {recentMasters.length > 0 && (
              <div className="mt-10">
                <h2 className="text-sm font-medium text-text-muted">
                  Мастера, к которым вы записывались
                </h2>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {recentMasters.map((master) => (
                    <MasterCard key={master.id} master={master} linkSource="favorite" />
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* Content */}
        {!isLoading && favorites && favorites.length > 0 && (
          <>
            {showSearch && (
              <div className="mt-6 flex items-center gap-2.5 rounded-full border border-border-interactive bg-card px-4 py-2.5 focus-within:border-border-focus">
                <Search size={16} className="shrink-0 text-text-muted" />
                <input
                  type="text"
                  inputMode="search"
                  enterKeyHint="search"
                  autoCapitalize="none"
                  autoCorrect="off"
                  aria-label="Поиск по избранному"
                  placeholder="Поиск по имени мастера..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="w-full bg-transparent text-sm font-medium text-foreground outline-none placeholder:text-text-placeholder"
                />
              </div>
            )}
            <div className="mt-4 flex gap-1 rounded-xl border border-border-rest bg-card p-1">
              <button
                onClick={() => { setSortBy('added'); track('favorites_sort_changed', { sortBy: 'added' }) }}
                className={cn(
                  'flex min-h-[var(--tap)] flex-1 items-center justify-center rounded-lg py-2 text-sm font-medium transition-all duration-200 active:scale-[0.98]',
                  sortBy === 'added'
                    ? 'bg-surface-tinted text-primary shadow-sm'
                    : 'text-text-muted hover:text-foreground',
                )}
              >
                Недавно добавленные
              </button>
              <button
                onClick={() => { setSortBy('visited'); track('favorites_sort_changed', { sortBy: 'visited' }) }}
                className={cn(
                  'flex min-h-[var(--tap)] flex-1 items-center justify-center rounded-lg py-2 text-sm font-medium transition-all duration-200 active:scale-[0.98]',
                  sortBy === 'visited'
                    ? 'bg-surface-tinted text-primary shadow-sm'
                    : 'text-text-muted hover:text-foreground',
                )}
              >
                Недавно посещали
              </button>
            </div>

            {filtered.length === 0 ? (
              <EmptyState
                data-testid="favorites-search-empty"
                size="compact"
                className="mt-4"
                page="favorites_search"
                title={`Ничего не найдено по запросу «${query.trim()}»`}
                description="Проверьте написание имени или сбросьте поиск, чтобы увидеть всё избранное"
                primaryAction={{ label: 'Сбросить поиск', onClick: () => setQuery('') }}
              />
            ) : (
              <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((card, i) => (
                  <FavoriteMasterCard key={card.master.id} card={card} index={i} />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </PullToRefreshWrapper>
  )
}
