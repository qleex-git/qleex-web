'use client'

import { Bell } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { usePushSubscription } from '@/hooks/usePushSubscription'
import {
  useUiState,
  useUpdateUiState,
  isDismissedRecently,
  SEVEN_DAYS_MS,
} from '@/hooks/useUiState'

function isStandalone() {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    ('standalone' in navigator && (navigator as { standalone?: boolean }).standalone === true)
  )
}

function isIOS() {
  if (typeof navigator === 'undefined') return false
  return /iPad|iPhone|iPod/.test(navigator.userAgent)
}

export function PushNotificationPrompt() {
  const { permission, isSubscribed, isSupported, subscribePush, isLoading } = usePushSubscription()
  // Dismissal moved from device-scoped localStorage to per-account
  // ui_state — new account on the same browser must see the prompt fresh.
  // See PR-1 in ~/.claude/plans/snazzy-swinging-river.md.
  const uiState = useUiState()
  const updateUiState = useUpdateUiState()
  const dismissed = isDismissedRecently(uiState.pushPromptDismissedAt, SEVEN_DAYS_MS)

  function handleDismiss() {
    updateUiState.mutate({ pushPromptDismissedAt: new Date().toISOString() })
  }

  async function handleEnable() {
    await subscribePush()
    // Mark dismissed too — enabling clears the prompt for the cooldown window.
    updateUiState.mutate({ pushPromptDismissedAt: new Date().toISOString() })
  }

  // iOS Safari non-PWA: show hint
  if (isIOS() && !isStandalone() && !dismissed) {
    return (
      <Card variant="flat" padding="sm" className="mx-4 mb-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
            <Bell size={18} className="text-primary" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium">Push-уведомления</p>
            <p className="mt-0.5 text-xs text-text-muted">
              Добавьте сайт на экран &laquo;Домой&raquo; для push-уведомлений
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={handleDismiss} className="shrink-0 text-xs">
            Не сейчас
          </Button>
        </div>
      </Card>
    )
  }

  // Don't show if: not supported, denied, subscribed, dismissed
  if (!isSupported || permission === 'denied' || isSubscribed || dismissed) return null

  return (
    <Card variant="flat" padding="sm" className="mx-4 mb-4">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
          <Bell size={18} className="text-primary" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-medium">Получайте уведомления о записях</p>
          <p className="mt-0.5 text-xs text-text-muted">
            Мгновенные уведомления о подтверждениях, отменах и напоминаниях
          </p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <Button size="sm" onClick={handleEnable} disabled={isLoading} className="flex-1">
          {isLoading ? 'Подключение...' : 'Включить'}
        </Button>
        <Button variant="ghost" size="sm" onClick={handleDismiss} className="text-xs">
          Не сейчас
        </Button>
      </div>
    </Card>
  )
}
