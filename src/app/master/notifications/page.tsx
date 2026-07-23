'use client'

import { useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { Bell } from 'lucide-react'
import { Button } from '@/components/ui/button'

import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useNotifications, useMarkRead } from '@/hooks/useNotifications'
import { NotificationItem } from '@/components/shared/NotificationItem'
import { handleNotificationClick } from '@/lib/notification-targets'
import { PushNotificationPrompt } from '@/components/shared/PushNotificationPrompt'
import { useToday } from '@/hooks/useToday'
import type { InboxNotification } from '@/types/api'

// F5 — see /app/notifications/page.tsx for rationale (identical to the
// client side). `now` parameter rather than `new Date()` body call keeps
// hydration stable.
function groupByDate(items: InboxNotification[], now: Date | null) {
  if (now == null) return []
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)

  const groups: { label: string; items: InboxNotification[] }[] = []
  let currentLabel = ''
  let currentItems: InboxNotification[] = []

  // Sequential grouping only opens a new section when the label changes, so an
  // unsorted feed (Today, Yesterday, Today…) would emit duplicate headers. Sort
  // date-desc first instead of trusting backend ordering.
  const sorted = [...items].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

  for (const item of sorted) {
    const d = new Date(item.createdAt)
    d.setHours(0, 0, 0, 0)
    const label = d >= today ? 'Сегодня' : d >= yesterday ? 'Вчера' : 'Ранее'
    if (label !== currentLabel) {
      if (currentItems.length > 0) groups.push({ label: currentLabel, items: currentItems })
      currentLabel = label
      currentItems = [item]
    } else {
      currentItems.push(item)
    }
  }
  if (currentItems.length > 0) groups.push({ label: currentLabel, items: currentItems })
  return groups
}

export default function MasterNotificationsPage() {
  const isReady = useRequireAuth()
  const router = useRouter()
  const { data: notifications, isLoading } = useNotifications()
  const { mutate: markRead } = useMarkRead()
  const now = useToday()

  const hasUnread = useMemo(() => notifications?.some((n) => !n.read) ?? false, [notifications])

  useEffect(() => {
    if (isReady && notifications && hasUnread) {
      const timer = setTimeout(() => markRead(undefined), 3000)
      return () => clearTimeout(timer)
    }
  }, [isReady, notifications, hasUnread, markRead])

  function handleClick(n: InboxNotification) {
    handleNotificationClick(n, 'master', (ids) => markRead(ids), router)
  }

  if (!isReady) return null

  if (isLoading) {
    return (
      <div className="space-y-3">
        <div className="h-6 w-32 rounded-lg motion-shimmer" />
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-16 w-full rounded-xl motion-shimmer" />
        ))}
      </div>
    )
  }

  if (!notifications || notifications.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 px-4 pt-24 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-tinted">
          <Bell size={28} className="text-muted-foreground" />
        </div>
        <div>
          <p className="text-sm font-medium">Нет уведомлений</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Когда появятся обновления по записям и поддержке, они будут здесь
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => router.push('/master/bookings')}>
          Посмотреть записи
        </Button>
      </div>
    )
  }

  const groups = groupByDate(notifications, now)

  return (
    <div className="mx-auto max-w-lg px-4 pt-4 pb-6">
      <PushNotificationPrompt />
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Уведомления</h1>
        {hasUnread && (
          <Button variant="ghost" size="sm" onClick={() => markRead(undefined)}>
            Отметить все прочитанными
          </Button>
        )}
      </div>

      {groups.map((group) => (
        <div key={group.label} className="mb-4">
          <p className="mb-1 px-3 text-xs font-medium text-muted-foreground">{group.label}</p>
          <div className="space-y-0.5">
            {group.items.map((n) => (
              <NotificationItem key={n.id} notification={n} onClick={handleClick} />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
