'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Heart, Search } from 'lucide-react'
import { useGuestFavoriteMasters } from '@/hooks/useFavorites'
import { FavoriteButton } from '@/components/shared/FavoriteButton'
import { MasterCardSkeleton } from '@/components/shared/MasterCard'
import { EmptyState } from '@/components/shared/EmptyState'
import { Card } from '@/components/ui/card'
import { useAuthSheetStore } from '@/stores/auth-sheet'
import { track } from '@/lib/analytics'

/**
 * `/favorites` for a visitor who has not signed in.
 *
 * Their picks live on the device, so there is no account-scoped enrichment to
 * show (`lastBookedAt`, `canBookAgain` and friends are all empty by definition
 * for someone who has never booked). This renders the honest subset: who they
 * saved, a way to open the profile, a way to un-save, and one non-blocking
 * nudge explaining that signing in carries the list across devices.
 *
 * Nothing here is gated: the visitor is not asked to authenticate to see what
 * they themselves saved.
 */
export function GuestFavoritesView() {
  const { data: masters, isLoading } = useGuestFavoriteMasters()
  const openAuth = useAuthSheetStore((s) => s.openAuth)
  const trackedRef = useRef(false)

  const count = masters?.length ?? 0

  useEffect(() => {
    if (masters && !trackedRef.current) {
      trackedRef.current = true
      track('favorites_page_viewed', { count: masters.length, guest: true })
    }
  }, [masters])

  return (
    <div className="mx-auto max-w-7xl px-5 pt-8 pb-8 sm:px-8">
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-64 -z-10"
        style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(var(--q-primary-rgb),0.08) 0%, transparent 70%)' }}
      />

      <h1 className="font-display text-2xl font-semibold text-foreground sm:text-3xl">
        Избранное
      </h1>

      {isLoading && (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <MasterCardSkeleton key={i} />
          ))}
        </div>
      )}

      {!isLoading && count === 0 && (
        <EmptyState
          data-testid="favorites-empty"
          className="justify-center py-20"
          page="favorites"
          icon={<Heart size={28} className="text-primary" />}
          iconClassName="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-surface-tinted"
          title="В избранном пока пусто"
          titleClassName="font-display text-xl font-semibold text-foreground"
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
      )}

      {!isLoading && count > 0 && (
        <>
          <Card
            variant="flat"
            padding="sm"
            data-testid="guest-favorites-nudge"
            className="mt-6 gap-3 rounded-xl bg-surface-tinted/50 sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="text-sm text-text-secondary">
              Избранное сохранено на этом устройстве. Войдите, чтобы оно было доступно везде.
            </p>
            <button
              data-testid="guest-favorites-signin"
              onClick={() => {
                track('guest_favorites_signin_clicked', { count })
                openAuth({ registrationContext: 'CLIENT' })
              }}
              className="shrink-0 rounded-full bg-primary px-5 py-2 text-sm font-bold text-white transition-all duration-200 hover:bg-primary/90 active:scale-[0.98]"
            >
              Войти
            </button>
          </Card>

          <div
            data-testid="guest-favorites-list"
            className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {masters!.map((master) => (
              <Card
                key={master.id}
                variant="flat"
                padding="sm"
                data-testid={`guest-favorite-${master.id}`}
                className="flex-row items-center gap-3 rounded-xl"
              >
                <Link
                  href={master.slug ? `/m/${master.slug}` : `/masters/${master.id}`}
                  className="flex min-w-0 flex-1 items-center gap-3"
                >
                  {master.avatarUrl ? (
                    <Image
                      src={master.avatarUrl}
                      alt=""
                      width={48}
                      height={48}
                      className="h-12 w-12 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <span
                      aria-hidden
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-tinted font-display text-xl font-semibold text-primary"
                    >
                      {master.displayName.slice(0, 1)}
                    </span>
                  )}
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-foreground">
                      {master.displayName}
                    </span>
                    <span className="block truncate text-xs text-text-muted">{master.city}</span>
                  </span>
                </Link>
                <FavoriteButton masterId={master.id} masterName={master.displayName} source="favorites_guest" />
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
