'use client'

import { Heart } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'
import { useAuthSheetStore } from '@/stores/auth-sheet'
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
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const openAuth = useAuthSheetStore((s) => s.openAuth)
  const { data: favoriteIds } = useFavoriteIds()
  const toggle = useToggleFavorite()

  const isFavorite = favoriteIds?.has(masterId) ?? false

  function handleClick(e: React.MouseEvent) {
    e.stopPropagation()
    e.preventDefault()

    if (!isAuthenticated) {
      openAuth()
      return
    }

    toggle.mutate({ masterId, isFavorite, source })

    if (!isFavorite) {
      const name = masterName ? `${masterName} — м` : 'М'
      toast.success(`${name}астер добавлен в избранное`)
    }
  }

  const iconSize = size === 'md' ? 22 : 18

  if (variant === 'labeled') {
    return (
      <button
        data-testid={`favorite-btn-${masterId}`}
        onClick={handleClick}
        className={cn(
          'flex items-center gap-2 rounded-xl border px-4 py-2 text-[13px] font-medium transition-all active:scale-[0.97]',
          isFavorite
            ? 'border-red-200 bg-red-50 text-red-600'
            : 'border-border-interactive text-text-secondary hover:border-red-200 hover:text-red-500',
        )}
      >
        <Heart
          size={15}
          className={cn(isFavorite ? 'fill-red-500 text-red-500' : '')}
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
        'p-2 -m-2 rounded-full transition-colors',
        'hover:bg-surface-tinted/80 active:scale-95',
        'motion-safe:transition-transform',
      )}
    >
      <Heart
        size={iconSize}
        className={cn(
          'transition-all',
          isFavorite
            ? 'fill-red-500 text-red-500 motion-safe:animate-[scale-heart_0.3s_ease-out]'
            : 'text-text-muted',
        )}
      />
    </button>
  )
}
