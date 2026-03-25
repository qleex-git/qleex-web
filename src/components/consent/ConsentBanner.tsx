'use client'

import { Button } from '@/components/ui/button'
import { useConsent } from '@/hooks/useConsent'
import { useConsentUiStore } from '@/stores/consent-ui'
import { useTMA } from '@/hooks/useTelegramApp'

export function ConsentBanner() {
  const { showBanner, globalState } = useConsent()
  const openPreferences = useConsentUiStore((s) => s.openPreferences)
  const { acceptAll, rejectNonEssential } = useConsent()
  const { isTMA } = useTMA()

  if (!showBanner) return null

  const isOutdated = globalState === 'OUTDATED'

  // TMA compact variant
  if (isTMA) {
    return (
      <div className="qleex-prefs-bar fixed inset-x-0 bottom-0 z-50 border-t bg-background px-4 py-3" role="alert">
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

  return (
    <div className="qleex-prefs-bar fixed inset-x-0 bottom-0 z-50 border-t bg-background px-4 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]" role="alert">
      <div className="mx-auto max-w-lg space-y-3">
        <p className="text-sm text-foreground">
          {isOutdated
            ? 'Мы обновили политику обработки данных. Пожалуйста, подтвердите ваш выбор.'
            : 'Мы используем аналитику и файлы cookie для улучшения работы сервиса.'}
        </p>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={acceptAll}>
            Принять все
          </Button>
          <Button size="sm" variant="ghost" onClick={rejectNonEssential}>
            Только необходимые
          </Button>
          <button
            type="button"
            className="ml-auto text-sm text-primary underline-offset-4 hover:underline"
            onClick={openPreferences}
          >
            Настроить
          </button>
        </div>
      </div>
    </div>
  )
}
