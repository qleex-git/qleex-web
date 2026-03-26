'use client'

import { Button } from '@/components/ui/button'
import { Heart } from 'lucide-react'
import { useFavoriteIds, useToggleFavorite } from '@/hooks/useFavorites'
import { track } from '@/lib/analytics'
import { useEffect, useRef } from 'react'

interface FavoritePromptProps {
  masterId: string
}

export function FavoritePrompt({ masterId }: FavoritePromptProps) {
  const { data: favoriteIds } = useFavoriteIds()
  const toggle = useToggleFavorite()
  const trackedRef = useRef(false)

  const isFavorite = favoriteIds?.has(masterId) ?? false

  useEffect(() => {
    if (!isFavorite && !trackedRef.current) {
      trackedRef.current = true
      track('favorite_prompt_shown', { context: 'booking_done' })
    }
  }, [isFavorite])

  if (isFavorite) return null

  function handleAccept() {
    toggle.mutate({ masterId, isFavorite: false, source: 'booking_done' })
    track('favorite_prompt_accepted', { context: 'booking_done' })
  }

  function handleDismiss() {
    track('favorite_prompt_dismissed', { context: 'booking_done' })
  }

  return (
    <div data-testid="favorite-prompt" className="rounded-xl border border-border bg-secondary/30 p-3 text-center space-y-2">
      <p className="text-sm text-muted-foreground">
        Сохранить мастера в избранное?
      </p>
      <div className="flex gap-2 justify-center">
        <Button
          data-testid="favorite-prompt-accept"
          size="sm"
          className="rounded-xl"
          onClick={handleAccept}
          disabled={toggle.isPending}
        >
          <Heart size={14} className="mr-1.5" />
          Да, сохранить
        </Button>
        <Button
          data-testid="favorite-prompt-dismiss"
          variant="ghost"
          size="sm"
          className="rounded-xl"
          onClick={handleDismiss}
        >
          Нет, спасибо
        </Button>
      </div>
    </div>
  )
}
