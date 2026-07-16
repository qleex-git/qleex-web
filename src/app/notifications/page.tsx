'use client'

import { useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { Bell } from 'lucide-react'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useNotifications, useMarkRead } from '@/hooks/useNotifications'
import { NotificationItem } from '@/components/shared/NotificationItem'
import { NotificationItemSkeleton } from '@/components/shared/NotificationItemSkeleton'
import { PullToRefreshWrapper } from '@/components/shared/PullToRefreshWrapper'
import { handleNotificationClick } from '@/lib/notification-targets'
import { PushNotificationPrompt } from '@/components/shared/PushNotificationPrompt'
import { useToday } from '@/hooks/useToday'
import type { InboxNotification } from '@/types/api'

// F5 — `now` is a parameter rather than `new Date()` in the function body.
// Previously the body's `new Date()` produced different values on server vs.
// client, causing hydration mismatch on the "Сегодня / Вчера / Ранее" grouping
// when SSR rendered near midnight. Caller passes a `useToday()` snapshot;
// while it's null (initial render), groupByDate returns an empty array and
// the page renders the loading skeleton — matches the server output.
function groupByDate(items: InboxNotification[], now: Date | null) {
  if (now == null) return []
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)

  // Sort newest-first before the single-pass grouping. The grouping only closes
  // a group when the label changes, so unsorted input could split one label
  // ("Сегодня") across two non-adjacent groups → duplicate React keys. Sorting
  // here makes the grouping independent of any backend ordering contract.
  const sorted = [...items].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )

  const groups: { label: string; items: InboxNotification[] }[] = []
  let currentLabel = ''
  let currentItems: InboxNotification[] = []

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

export default function NotificationsPage() {
  const isReady = useRequireAuth()
  const router = useRouter()
  const { data: notifications, isLoading, refetch } = useNotifications()
  const { mutate: markRead } = useMarkRead()
  const now = useToday()

  const hasUnread = useMemo(() => notifications?.some((n) => !n.read) ?? false, [notifications])

  useEffect(() => {
    if (isReady && notifications && hasUnread) {
      markRead(undefined)
    }
  }, [isReady, notifications, hasUnread, markRead])

  function handleClick(n: InboxNotification) {
    handleNotificationClick(n, 'client', (ids) => markRead(ids), router)
  }

  if (!isReady) return null

  return (
    <PullToRefreshWrapper onRefresh={async () => { await refetch() }} page="notifications">
      <PushNotificationPrompt />

      <div className="mx-auto max-w-2xl px-5 pt-8 pb-8 sm:px-8">

        {/* Ambient gradient */}
        <div
          className="pointer-events-none fixed inset-x-0 top-0 h-64 -z-10"
          style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(var(--raw-violet-rgb),0.08) 0%, transparent 70%)' }}
        />

        {/* Loading */}
        {isLoading && (
          <>
            <div className="h-7 w-40 rounded-lg motion-shimmer" />
            <div className="mt-6 space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <NotificationItemSkeleton key={i} />
              ))}
            </div>
          </>
        )}

        {/* Empty */}
        {!isLoading && (!notifications || notifications.length === 0) && (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-surface-tinted">
              <Bell size={28} className="text-primary" />
            </div>
            <p className="font-display text-lg font-semibold text-foreground">
              Нет уведомлений
            </p>
            <p className="mt-2 max-w-xs text-[14px] text-text-muted">
              Когда появятся обновления по записям и поддержке, они будут здесь
            </p>
            <button
              onClick={() => router.push('/masters')}
              className="mt-6 rounded-full border border-border-interactive px-6 py-2.5 text-[14px] font-medium text-text-secondary transition-all duration-200 hover:border-border-focus hover:bg-surface-tinted"
            >
              Найти мастера
            </button>
          </div>
        )}

        {/* Content */}
        {!isLoading && notifications && notifications.length > 0 && (() => {
          const groups = groupByDate(notifications, now)
          return (
            <>
              <div className="flex items-center justify-between">
                <h1 className="font-display text-[24px] font-semibold text-foreground sm:text-[28px]">
                  Уведомления
                </h1>
                {hasUnread && (
                  <button
                    onClick={() => markRead(undefined)}
                    className="min-h-[var(--tap)] text-[13px] font-medium text-primary transition-colors hover:text-primary/80"
                  >
                    Прочитать все
                  </button>
                )}
              </div>

              <div className="mt-6 space-y-6">
                {groups.map((group) => (
                  <div key={group.label}>
                    <p className="mb-2 px-1 text-[12px] font-medium uppercase tracking-wider text-text-muted">
                      {group.label}
                    </p>
                    <div className="space-y-1">
                      {group.items.map((n) => (
                        <NotificationItem key={n.id} notification={n} onClick={handleClick} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )
        })()}
      </div>
    </PullToRefreshWrapper>
  )
}
