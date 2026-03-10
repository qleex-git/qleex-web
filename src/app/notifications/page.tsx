'use client'

import { useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { Bell } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useNotifications, useMarkRead } from '@/hooks/useNotifications'
import { NotificationItem } from '@/components/shared/NotificationItem'
import { NotificationItemSkeleton } from '@/components/shared/NotificationItemSkeleton'
import { PullToRefreshWrapper } from '@/components/shared/PullToRefreshWrapper'
import type { InboxNotification } from '@/types/api'

function groupByDate(items: InboxNotification[]) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)

  const groups: { label: string; items: InboxNotification[] }[] = []
  let currentLabel = ''
  let currentItems: InboxNotification[] = []

  for (const item of items) {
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

export default function NotificationsPage() {
  const isReady = useRequireAuth()
  const router = useRouter()
  const { data: notifications, isLoading, refetch } = useNotifications()
  const { mutate: markRead } = useMarkRead()

  const hasUnread = useMemo(() => notifications?.some((n) => !n.read) ?? false, [notifications])

  useEffect(() => {
    if (isReady && notifications && hasUnread) {
      markRead(undefined)
    }
  }, [isReady, notifications, hasUnread, markRead])

  function handleClick(n: InboxNotification) {
    markRead([n.id])
    if (n.entityType === 'BOOKING') {
      router.push('/bookings')
    } else if (n.entityType === 'TICKET' && n.entityId) {
      router.push(`/tickets/${n.entityId}`)
    } else if (n.entityType === 'REVIEW') {
      router.push('/bookings')
    } else if (n.entityType === 'PAYMENT') {
      router.push('/bookings')
    }
  }

  if (!isReady) return null

  return (
    <PullToRefreshWrapper onRefresh={async () => { await refetch() }} page="notifications">
      {isLoading && (
        <div className="mx-auto max-w-lg space-y-3 px-4 pt-6">
          <div className="h-6 w-32" />
          {Array.from({ length: 5 }).map((_, i) => (
            <NotificationItemSkeleton key={i} />
          ))}
        </div>
      )}

      {!isLoading && (!notifications || notifications.length === 0) && (
        <div className="flex flex-col items-center justify-center gap-4 px-4 pt-24 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted">
            <Bell size={28} className="text-muted-foreground" />
          </div>
          <div>
            <p className="text-sm font-medium">Нет уведомлений</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Когда появятся обновления по записям и поддержке, они будут здесь
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => router.push('/masters')}>
            Найти мастера
          </Button>
        </div>
      )}

      {!isLoading && notifications && notifications.length > 0 && (() => {
        const groups = groupByDate(notifications)
        return (
          <div className="mx-auto max-w-lg px-4 pt-4 pb-6">
            <div className="mb-4 flex items-center justify-between">
              <h1 className="text-lg font-semibold">Уведомления</h1>
              {hasUnread && (
                <Button variant="ghost" size="sm" onClick={() => markRead(undefined)}>
                  Отметить все прочитанным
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
      })()}
    </PullToRefreshWrapper>
  )
}
