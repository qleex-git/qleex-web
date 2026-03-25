'use client'

import { useEffect, useState } from 'react'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { useConsentStore } from '@/stores/consent'
import { useConsentUiStore } from '@/stores/consent-ui'
import { writeUpdate } from '@/lib/consent-sync'
import { Lock } from 'lucide-react'
import type { AnalyticsConsentMode, ConsentDecision } from '@/types/consent'

export function ConsentPreferencesSheet() {
  const open = useConsentUiStore((s) => s.preferencesOpen)
  const closePreferences = useConsentUiStore((s) => s.closePreferences)

  const store = useConsentStore()

  const [functional, setFunctional] = useState<ConsentDecision>(store.functional)
  const [analytics, setAnalytics] = useState<ConsentDecision>(store.analytics)
  const [analyticsMode, setAnalyticsMode] = useState<AnalyticsConsentMode>(store.analyticsMode)
  const [marketing, setMarketing] = useState<ConsentDecision>(store.marketing)

  // Sync local state when sheet opens (reflect latest store values)
  useEffect(() => {
    if (open) {
      setFunctional(store.functional)
      setAnalytics(store.analytics)
      setAnalyticsMode(store.analyticsMode === 'OFF' ? 'REDUCED' : store.analyticsMode)
      setMarketing(store.marketing)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  function handleSave() {
    const effectiveMode: AnalyticsConsentMode = analytics === 'GRANTED' ? analyticsMode : 'OFF'
    writeUpdate({ functional, analytics, analyticsMode: effectiveMode, marketing })
    closePreferences()
  }

  return (
    <ResponsiveSheet open={open} onOpenChange={(v) => !v && closePreferences()} context="consent-preferences" title="Настройки конфиденциальности">
      <div className="space-y-6 p-1">
        <h2 className="text-lg font-semibold">Настройки конфиденциальности</h2>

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
    </ResponsiveSheet>
  )
}
