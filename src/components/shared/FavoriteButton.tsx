'use client'

import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { Heart } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'
import { useFavoriteIds, useToggleFavorite } from '@/hooks/useFavorites'
import { buildFullPath, buildLocalAuthUrl } from '@/lib/urls'

interface FavoriteButtonProps {
  masterId: string
  size?: 'sm' | 'md'
  source?: string
}

export function FavoriteButton({ masterId, size = 'sm', source = 'card' }: FavoriteButtonProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const { data: favoriteIds } = useFavoriteIds()
  const toggle = useToggleFavorite()

  const isFavorite = favoriteIds?.has(masterId) ?? false

  function handleClick(e: React.MouseEvent) {
    e.stopPropagation()
    e.preventDefault()

    if (!isAuthenticated) {
      const search = searchParams.toString()
      router.push(buildLocalAuthUrl(buildFullPath(pathname, search)))
      return
    }

    toggle.mutate({ masterId, isFavorite, source })
  }

  const iconSize = size === 'md' ? 22 : 18

  return (
    <button
      data-testid={`favorite-btn-${masterId}`}
      onClick={handleClick}
      aria-label={isFavorite ? 'Убрать из избранного' : 'Добавить в избранное'}
      className={cn(
        'p-2 -m-2 rounded-full transition-colors duration-[--duration-micro]',
        'hover:bg-muted/50 active:scale-95',
        'motion-safe:transition-transform',
      )}
    >
      <Heart
        size={iconSize}
        className={cn(
          'transition-all',
          isFavorite
            ? 'fill-red-500 text-red-500 motion-safe:animate-[scale-heart_0.3s_ease-out]'
            : 'text-muted-foreground',
        )}
      />
    </button>
  )
}
