'use client'

import { useEffect, useRef, useState } from 'react'
import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { useConsentStore } from '@/stores/consent'
import { useConsentUiStore } from '@/stores/consent-ui'
import { writeUpdate } from '@/lib/consent-sync'
import { Lock, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { AnalyticsConsentMode, ConsentDecision } from '@/types/consent'

export function ConsentPreferencesSheet() {
  const open = useConsentUiStore((s) => s.preferencesOpen)
  const closePreferences = useConsentUiStore((s) => s.closePreferences)

  const store = useConsentStore()
  const panelRef = useRef<HTMLDivElement>(null)

  const [functional, setFunctional] = useState<ConsentDecision>(store.functional)
  const [analytics, setAnalytics] = useState<ConsentDecision>(store.analytics)
  const [analyticsMode, setAnalyticsMode] = useState<AnalyticsConsentMode>(store.analyticsMode)
  const [marketing, setMarketing] = useState<ConsentDecision>(store.marketing)

  const [mounted, setMounted] = useState(false)

  // Sync local state when panel opens
  useEffect(() => {
    if (open) {
      setFunctional(store.functional)
      setAnalytics(store.analytics)
      setAnalyticsMode(store.analyticsMode === 'OFF' ? 'REDUCED' : store.analyticsMode)
      setMarketing(store.marketing)
      requestAnimationFrame(() => setMounted(true))
    } else {
      setMounted(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // Close on Escape
  useEffect(() => {
    if (!open) return
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') closePreferences()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [open, closePreferences])

  // Close on click outside
  useEffect(() => {
    if (!open) return
    function handleClick(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        closePreferences()
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open, closePreferences])

  function handleSave() {
    const effectiveMode: AnalyticsConsentMode = analytics === 'GRANTED' ? analyticsMode : 'OFF'
    writeUpdate({ functional, analytics, analyticsMode: effectiveMode, marketing })
    closePreferences()
  }

  if (!open) return null

  return (
    <div
      ref={panelRef}
      className={cn(
        'fixed z-50 transition-all duration-200 ease-out',
        // Mobile: full-width bottom popup above banner
        'inset-x-0 bottom-0 border-t bg-background/98 backdrop-blur-md',
        'px-4 pt-4 pb-[calc(1rem+var(--sai-bottom))]',
        // Desktop: floating card bottom-left, above the banner
        'md:inset-x-auto md:bottom-5 md:left-5 md:w-[380px]',
        'md:rounded-2xl md:border md:border-border/60 md:shadow-xl md:pb-5',
        // Animation
        mounted
          ? 'translate-y-0 opacity-100 md:translate-x-0'
          : 'translate-y-full opacity-0 md:translate-y-0 md:-translate-x-[calc(100%+2rem)]',
      )}
      role="dialog"
      aria-label="Настройки конфиденциальности"
    >
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">Настройки конфиденциальности</h2>
          <button
            type="button"
            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            onClick={closePreferences}
            aria-label="Закрыть"
          >
            <X size={16} />
          </button>
        </div>

        {/* Essential — locked */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-muted-foreground" />
            <div>
              <Label className="text-sm font-medium">Необходимые</Label>
              <p className="text-xs text-muted-foreground">Авторизация, город, сессия</p>
            </div>
          </div>
          <Switch checked disabled aria-label="Необходимые cookie" />
        </div>

        {/* Functional */}
        <div className="flex items-center justify-between">
          <div>
            <Label className="text-sm font-medium">Функциональные</Label>
            <p className="text-xs text-muted-foreground">Тема, настройки уведомлений</p>
          </div>
          <Switch
            checked={functional === 'GRANTED'}
            onCheckedChange={(v) => setFunctional(v ? 'GRANTED' : 'DENIED')}
            aria-label="Функциональные cookie"
          />
        </div>

        {/* Analytics */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-sm font-medium">Статистика</Label>
              <p className="text-xs text-muted-foreground">Аналитика использования сервиса</p>
            </div>
            <Switch
              checked={analytics === 'GRANTED'}
              onCheckedChange={(v) => setAnalytics(v ? 'GRANTED' : 'DENIED')}
              aria-label="Статистика"
            />
          </div>

          {analytics === 'GRANTED' && (
            <div className="ml-4 space-y-2 rounded-lg bg-muted/50 p-3">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="analyticsMode"
                  checked={analyticsMode === 'REDUCED'}
                  onChange={() => setAnalyticsMode('REDUCED')}
                  className="accent-primary"
                />
                <span>
                  <span className="font-medium">Сокращённая</span>
                  <span className="block text-xs text-muted-foreground">Обезличенные агрегированные данные</span>
                </span>
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="analyticsMode"
                  checked={analyticsMode === 'FULL'}
                  onChange={() => setAnalyticsMode('FULL')}
                  className="accent-primary"
                />
                <span>
                  <span className="font-medium">Полная</span>
                  <span className="block text-xs text-muted-foreground">Детальная аналитика с идентификатором сессии</span>
                </span>
              </label>
            </div>
          )}
        </div>

        {/* Marketing */}
        <div className="flex items-center justify-between">
          <div>
            <Label className="text-sm font-medium">Маркетинг</Label>
            <p className="text-xs text-muted-foreground">Google Analytics и рекламные инструменты</p>
          </div>
          <Switch
            checked={marketing === 'GRANTED'}
            onCheckedChange={(v) => setMarketing(v ? 'GRANTED' : 'DENIED')}
            aria-label="Маркетинг"
          />
        </div>

        <Button onClick={handleSave} className="w-full">
          Сохранить
        </Button>
      </div>
    </div>
  )
}
