'use client'

import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { useConsent } from '@/hooks/useConsent'
import { useConsentStore } from '@/stores/consent'
import { useConsentUiStore } from '@/stores/consent-ui'
import { writeUpdate } from '@/lib/consent-sync'
import { useTMA } from '@/hooks/useTelegramApp'
import { cn } from '@/lib/utils'
import { ArrowLeft, Cookie, Lock, Shield } from 'lucide-react'
import type { AnalyticsConsentMode, ConsentDecision } from '@/types/consent'

function BannerView({
  isOutdated,
  onAcceptAll,
  onRejectNonEssential,
  onOpenPreferences,
}: {
  isOutdated: boolean
  onAcceptAll: () => void
  onRejectNonEssential: () => void
  onOpenPreferences: () => void
}) {
  return (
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

      <p className="text-sm text-text-muted md:leading-relaxed">
        {isOutdated
          ? 'Мы обновили политику обработки данных. Пожалуйста, подтвердите ваш выбор.'
          : 'Мы используем аналитику и файлы cookie для улучшения работы сервиса.'}
      </p>

      {/* Mobile: inline row. Desktop: stacked buttons */}
      <div className="flex items-center gap-2 md:flex-col md:items-stretch">
        <Button size="sm" onClick={onAcceptAll} className="md:h-9">
          Принять все
        </Button>
        <Button size="sm" variant="ghost" onClick={onRejectNonEssential} className="md:h-9">
          Только необходимые
        </Button>
        <button
          type="button"
          className="ml-auto rounded-md px-2.5 py-1 text-sm text-text-muted transition-colors hover:bg-surface-tinted hover:text-foreground md:ml-0 md:text-center md:text-xs"
          onClick={onOpenPreferences}
        >
          Настроить
        </button>
      </div>
    </div>
  )
}

function PreferencesView({ onBack }: { onBack: () => void }) {
  const store = useConsentStore()
  const closePreferences = useConsentUiStore((s) => s.closePreferences)

  // UI defaults: toggles start ON so users opt-out; store stays UNDECIDED until Save
  const decided = store.functional !== 'UNDECIDED'
  const [functional, setFunctional] = useState<ConsentDecision>(decided ? store.functional : 'GRANTED')
  const [analytics, setAnalytics] = useState<ConsentDecision>(decided ? store.analytics : 'GRANTED')
  const [analyticsMode, setAnalyticsMode] = useState<AnalyticsConsentMode>(
    decided ? (store.analyticsMode === 'OFF' ? 'REDUCED' : store.analyticsMode) : 'FULL',
  )
  const [marketing, setMarketing] = useState<ConsentDecision>(decided ? store.marketing : 'GRANTED')

  function handleSave() {
    const effectiveMode: AnalyticsConsentMode = analytics === 'GRANTED' ? analyticsMode : 'OFF'
    writeUpdate({ functional, analytics, analyticsMode: effectiveMode, marketing })
    closePreferences()
  }

  return (
    <div className="space-y-4">
      {/* Header with back */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="rounded-md p-1 text-text-muted transition-colors hover:bg-surface-tinted hover:text-foreground"
          onClick={onBack}
          aria-label="Назад"
        >
          <ArrowLeft size={16} />
        </button>
        <h2 className="text-sm font-semibold">Настройки конфиденциальности</h2>
      </div>

      {/* Essential — locked */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-text-muted" />
          <div>
            <Label className="text-sm font-medium">Необходимые</Label>
            <p className="text-xs text-text-muted">Авторизация, город, сессия</p>
          </div>
        </div>
        <Switch checked disabled aria-label="Необходимые cookie" />
      </div>

      {/* Functional */}
      <div className="flex items-center justify-between">
        <div>
          <Label className="text-sm font-medium">Функциональные</Label>
          <p className="text-xs text-text-muted">Тема, настройки уведомлений</p>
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
            <p className="text-xs text-text-muted">Аналитика использования сервиса</p>
          </div>
          <Switch
            checked={analytics === 'GRANTED'}
            onCheckedChange={(v) => setAnalytics(v ? 'GRANTED' : 'DENIED')}
            aria-label="Статистика"
          />
        </div>

        {analytics === 'GRANTED' && (
          <div className="ml-4 space-y-2 rounded-lg bg-surface-tinted p-3">
            <label htmlFor="analytics-mode-reduced" aria-label="Сокращённая аналитика" className="flex items-center gap-2 text-sm">
              <input
                id="analytics-mode-reduced"
                type="radio"
                name="analyticsMode"
                aria-label="Сокращённая аналитика"
                checked={analyticsMode === 'REDUCED'}
                onChange={() => setAnalyticsMode('REDUCED')}
                className="accent-primary"
              />
              <span>
                <span className="font-medium">Сокращённая</span>
                <span className="block text-xs text-text-muted">Обезличенные агрегированные данные</span>
              </span>
            </label>
            <label htmlFor="analytics-mode-full" aria-label="Полная аналитика" className="flex items-center gap-2 text-sm">
              <input
                id="analytics-mode-full"
                type="radio"
                name="analyticsMode"
                aria-label="Полная аналитика"
                checked={analyticsMode === 'FULL'}
                onChange={() => setAnalyticsMode('FULL')}
                className="accent-primary"
              />
              <span>
                <span className="font-medium">Полная</span>
                <span className="block text-xs text-text-muted">Детальная аналитика с идентификатором сессии</span>
              </span>
            </label>
          </div>
        )}
      </div>

      {/* Marketing */}
      <div className="flex items-center justify-between">
        <div>
          <Label className="text-sm font-medium">Маркетинг</Label>
          <p className="text-xs text-text-muted">Google Analytics и рекламные инструменты</p>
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
  )
}

export function ConsentBanner() {
  const { showBanner, globalState } = useConsent()
  const { acceptAll, rejectNonEssential } = useConsent()
  const { isTMA } = useTMA()

  const view = useConsentUiStore((s) => s.view)
  const preferencesOpen = useConsentUiStore((s) => s.preferencesOpen)
  const openPreferences = useConsentUiStore((s) => s.openPreferences)
  const backToBanner = useConsentUiStore((s) => s.backToBanner)

  // Widget renders in two situations:
  //   1. `showBanner` — first-visit/OUTDATED prompt (NO_DECISION → user must
  //      pick before analytics/marketing load — 152-ФЗ / /legal/cookies §3).
  //   2. `preferencesOpen` — explicit re-open from /settings/privacy
  //      ("Конфиденциальность" page) after user already DECIDED. Closes
  //      the §3 promise "Изменить решение можно в любой момент через
  //      настройки профиля → «Конфиденциальность»".
  const shouldRender = showBanner || preferencesOpen

  const [mounted, setMounted] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const prevShowRef = useRef(shouldRender)

  // Combined effect: track mount animation + leaving state

  useEffect(() => {
    const wasShowing = prevShowRef.current
    prevShowRef.current = shouldRender

    if (shouldRender) {
      requestAnimationFrame(() => setMounted(true))
    } else if (wasShowing) {
      setLeaving(true) // eslint-disable-line react-hooks/set-state-in-effect -- animation exit
    }
  }, [shouldRender])

  if (!shouldRender && !leaving) return null

  const isOutdated = globalState === 'OUTDATED'
  const isVisible = mounted && !leaving

  // TMA — compact full-width bar
  if (isTMA) {
    return (
      <div
        className={cn(
          'qleex-prefs-bar fixed inset-x-0 bottom-0 z-50 border-t bg-surface-base/95 backdrop-blur-sm px-4 py-3 transition-all duration-300 ease-out',
          isVisible ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0',
        )}
        role="alert"
        onTransitionEnd={() => { if (leaving) setLeaving(false) }}
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-text-muted">Аналитика и cookie</p>
          <div className="flex gap-2">
            <Button size="sm" onClick={acceptAll}>Принять</Button>
            <Button size="sm" variant="ghost" onClick={openPreferences}>Настр.</Button>
          </div>
        </div>
      </div>
    )
  }

  // Single container — switches between banner and preferences views
  return (
    <div
      className={cn(
        'qleex-prefs-bar fixed z-50 transition-all duration-300 ease-out',
        // Mobile: full-width bottom bar
        'inset-x-0 bottom-0 border-t bg-surface-base/95 backdrop-blur-sm',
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
      {view === 'banner' ? (
        <BannerView
          isOutdated={isOutdated}
          onAcceptAll={acceptAll}
          onRejectNonEssential={rejectNonEssential}
          onOpenPreferences={openPreferences}
        />
      ) : (
        <PreferencesView onBack={backToBanner} />
      )}
    </div>
  )
}
