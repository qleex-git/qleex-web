'use client'

import { useState } from 'react'
import { Bell } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { usePushSubscription } from '@/hooks/usePushSubscription'

const DISMISS_KEY = 'push-prompt-dismissed-at'
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000 // 7 days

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
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === 'undefined') return true
    const stored = localStorage.getItem(DISMISS_KEY)
    if (!stored) return false
    return Date.now() - Number(stored) < DISMISS_COOLDOWN_MS
  })

  function handleDismiss() {
    localStorage.setItem(DISMISS_KEY, String(Date.now()))
    setDismissed(true)
  }

  async function handleEnable() {
    await subscribePush()
    setDismissed(true)
  }

  // iOS Safari non-PWA: show hint
  if (isIOS() && !isStandalone() && !dismissed) {
    return (
      <div className="mx-4 mb-4 rounded-2xl border bg-card p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
            <Bell size={18} className="text-primary" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium">Push-уведомления</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Добавьте сайт на экран &laquo;Домой&raquo; для push-уведомлений
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={handleDismiss} className="shrink-0 text-xs">
            Не сейчас
          </Button>
        </div>
      </div>
    )
  }

  // Don't show if: not supported, denied, subscribed, dismissed
  if (!isSupported || permission === 'denied' || isSubscribed || dismissed) return null

  return (
    <div className="mx-4 mb-4 rounded-2xl border bg-card p-4">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
          <Bell size={18} className="text-primary" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-medium">Получайте уведомления о записях</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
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
    </div>
  )
}
