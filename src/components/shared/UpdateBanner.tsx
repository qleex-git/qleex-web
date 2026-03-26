'use client'

import { RefreshCw, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useUpdatePrompt } from '@/hooks/useUpdatePrompt'

export function UpdateBanner() {
  const { updateAvailable, update, dismiss } = useUpdatePrompt()

  if (!updateAvailable) return null

  return (
    <div data-testid="update-banner" className="border-b bg-primary/5 px-4 py-3">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
          <RefreshCw size={20} className="text-primary" />
        </div>
        <p className="flex-1 text-sm font-medium">Доступно обновление</p>
        <Button size="sm" onClick={update} className="shrink-0 rounded-xl">
          Обновить
        </Button>
        <button
          onClick={dismiss}
          className="shrink-0 rounded-full p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors duration-[--duration-micro]"
          aria-label="Закрыть"
        >
          <X size={18} />
        </button>
      </div>
    </div>
  )
}
