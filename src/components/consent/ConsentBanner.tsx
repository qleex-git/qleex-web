'use client'

import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useConsent } from '@/hooks/useConsent'
import { useConsentUiStore } from '@/stores/consent-ui'
import { useTMA } from '@/hooks/useTelegramApp'
import { cn } from '@/lib/utils'
import { Cookie, Shield } from 'lucide-react'

export function ConsentBanner() {
  const { showBanner, globalState } = useConsent()
  const openPreferences = useConsentUiStore((s) => s.openPreferences)
  const { acceptAll, rejectNonEssential } = useConsent()
  const { isTMA } = useTMA()

  const [mounted, setMounted] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const prevShowRef = useRef(showBanner)

  useEffect(() => {
    if (showBanner) {
      requestAnimationFrame(() => setMounted(true))
    }
  }, [showBanner])

  useEffect(() => {
    if (prevShowRef.current && !showBanner) {
      setLeaving(true)
    }
    prevShowRef.current = showBanner
  }, [showBanner])

  if (!showBanner && !leaving) return null

  const isOutdated = globalState === 'OUTDATED'
  const isVisible = mounted && !leaving

  // TMA — compact full-width bar (unchanged behavior)
  if (isTMA) {
    return (
      <div
        className={cn(
          'qleex-prefs-bar fixed inset-x-0 bottom-0 z-50 border-t bg-background/95 backdrop-blur-sm px-4 py-3 transition-all duration-300 ease-out',
          isVisible ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0',
        )}
        role="alert"
        onTransitionEnd={() => { if (leaving) setLeaving(false) }}
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">Аналитика и cookie</p>
          <div className="flex gap-2">
            <Button size="sm" onClick={acceptAll}>Принять</Button>
            <Button size="sm" variant="ghost" onClick={openPreferences}>Настр.</Button>
          </div>
        </div>
      </div>
    )
  }

  // Mobile: full-width bottom bar. Desktop (md+): floating popup bottom-left.
  return (
    <div
      className={cn(
        'qleex-prefs-bar fixed z-50 transition-all duration-300 ease-out',
        // Mobile: full-width bottom bar
        'inset-x-0 bottom-0 border-t bg-background/95 backdrop-blur-sm',
        'px-4 py-4 pb-[calc(1rem+var(--sai-bottom))]',
        // Desktop: floating card bottom-left
        'md:inset-x-auto md:bottom-5 md:left-5 md:w-[380px]',
        'md:rounded-2xl md:border md:border-border/60 md:shadow-xl md:pb-4',
        // Animation
        isVisible
          ? 'translate-y-0 opacity-100 md:translate-x-0'
          : 'translate-y-full opacity-0 md:translate-y-0 md:-translate-x-[calc(100%+2rem)]',
      )}
      role="alert"
      onTransitionEnd={() => { if (leaving) setLeaving(false) }}
    >
      <div className="space-y-3">
        {/* Desktop header with icon */}
        <div className="hidden items-center gap-2.5 md:flex">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10">
            {isOutdated
              ? <Shield size={16} className="text-primary" />
              : <Cookie size={16} className="text-primary" />}
          </div>
          <p className="text-sm font-medium text-foreground">
            {isOutdated ? 'Обновление политики' : 'Cookie и аналитика'}
          </p>
        </div>

        <p className="text-sm text-muted-foreground md:leading-relaxed">
          {isOutdated
            ? 'Мы обновили политику обработки данных. Пожалуйста, подтвердите ваш выбор.'
            : 'Мы используем аналитику и файлы cookie для улучшения работы сервиса.'}
        </p>

        {/* Mobile: inline row. Desktop: stacked buttons */}
        <div className="flex items-center gap-2 md:flex-col md:items-stretch">
          <Button size="sm" onClick={acceptAll} className="md:h-9">
            Принять все
          </Button>
          <Button size="sm" variant="ghost" onClick={rejectNonEssential} className="md:h-9">
            Только необходимые
          </Button>
          <button
            type="button"
            className="ml-auto rounded-md px-2.5 py-1 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:ml-0 md:text-center md:text-xs"
            onClick={openPreferences}
          >
            Настроить
          </button>
        </div>
      </div>
    </div>
  )
}
