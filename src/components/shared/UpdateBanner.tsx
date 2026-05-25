'use client'

import { RefreshCw, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useUpdatePrompt } from '@/hooks/useUpdatePrompt'

export function UpdateBanner() {
  const { updateAvailable, update, dismiss } = useUpdatePrompt()

  if (!updateAvailable) return null

  return (
    <div data-testid="update-banner" className="border-b bg-primary/5 px-4 py-1.5">
      <div className="mx-auto flex max-w-6xl items-center gap-2.5">
        <RefreshCw size={14} className="shrink-0 text-primary" />
        <p className="flex-1 min-w-0 truncate text-xs font-medium">Доступно обновление</p>
        <Button
          size="sm"
          onClick={update}
          className="shrink-0 rounded-full px-3 py-1 h-auto text-[11px] font-semibold"
        >
          Обновить
        </Button>
        <button
          onClick={dismiss}
          className="shrink-0 rounded-full p-0.5 text-text-muted hover:text-foreground hover:bg-surface-tinted transition-colors"
          aria-label="Закрыть"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  )
}
