'use client'

import { Heart } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useFavoriteIds, useToggleFavorite } from '@/hooks/useFavorites'
import { toast } from 'sonner'

interface FavoriteButtonProps {
  masterId: string
  masterName?: string
  size?: 'sm' | 'md'
  source?: string
  variant?: 'icon' | 'labeled'
}

export function FavoriteButton({ masterId, masterName, size = 'sm', source = 'card', variant = 'icon' }: FavoriteButtonProps) {
  const { data: favoriteIds } = useFavoriteIds()
  const toggle = useToggleFavorite()

  const isFavorite = favoriteIds?.has(masterId) ?? false

  function announceAdded() {
    const name = masterName ? `${masterName} — м` : 'М'
    toast.success(`${name}астер добавлен в избранное`)
  }

  // No auth branch here — and that is the point.
  //
  // This used to intercept an anonymous tap, open the auth sheet, and replay the
  // favourite after login (carefully NOT as a blind toggle: re-firing on an
  // account that already had the master would have REMOVED it). Guest favourites
  // subsume that: the tap now persists to localStorage immediately, so nothing
  // is pending and nothing can be lost, and `useFavorites` folds the device's
  // picks into the account at login as a UNION — the same non-destructive rule,
  // generalised from one master to all of them. `useToggleFavorite` routes to
  // localStorage or to the API depending on the session; the button only ever
  // expresses "flip this one".
  function handleClick(e: React.MouseEvent) {
    e.stopPropagation()
    e.preventDefault()

    toggle.mutate({ masterId, isFavorite, source })

    // `guestCapReached` means the add was refused and the hook already told the
    // visitor why — confirming "added!" on top of that would be a lie.
    if (!isFavorite && !toggle.guestCapReached) {
      announceAdded()
    }
  }

  const iconSize = size === 'md' ? 22 : 18

  if (variant === 'labeled') {
    return (
      <button
        data-testid={`favorite-btn-${masterId}`}
        onClick={handleClick}
        className={cn(
          'flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium transition-all active:scale-[0.97]',
          isFavorite
            ? 'border-red-500/20 dark:border-red-400/25 bg-red-500/10 dark:bg-red-400/15 text-red-700 dark:text-red-300'
            : 'border-border-interactive text-text-secondary hover:border-red-500/30 dark:hover:border-red-400/30 hover:text-red-600 dark:hover:text-red-400',
        )}
      >
        <Heart
          size={15}
          className={cn(isFavorite ? 'fill-red-600 text-red-600 dark:fill-red-400 dark:text-red-400' : '')}
        />
        {isFavorite ? 'В избранном' : 'В избранное'}
      </button>
    )
  }

  return (
    <button
      data-testid={`favorite-btn-${masterId}`}
      onClick={handleClick}
      aria-label={isFavorite ? 'Убрать из избранного' : 'Добавить в избранное'}
      className={cn(
        'p-3 -m-3 rounded-full transition-colors',
        'hover:bg-surface-tinted/80 active:scale-95',
        'motion-safe:transition-transform',
      )}
    >
      <Heart
        size={iconSize}
        className={cn(
          'transition-all',
          isFavorite
            ? 'fill-red-600 text-red-600 dark:fill-red-400 dark:text-red-400 motion-safe:animate-[scale-heart_0.3s_ease-out]'
            : 'text-text-muted',
        )}
      />
    </button>
  )
}
