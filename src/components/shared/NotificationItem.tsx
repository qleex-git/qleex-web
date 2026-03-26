import { Banknote, BellRing, CalendarDays, CalendarPlus, Clock, Star, HelpCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { track } from '@/lib/analytics'
import type { InboxNotification } from '@/types/api'

interface NotificationItemProps {
  notification: InboxNotification
  onClick: (n: InboxNotification) => void
}

function renderIcon(type: string) {
  if (type === 'WAITLIST_AVAILABLE') return <BellRing size={18} />
  if (type === 'TIP_RECEIVED') return <Banknote size={18} />
  if (type === 'REBOOK_REMINDER') return <CalendarPlus size={18} />
  if (type.startsWith('BOOKING_') || type === 'AUTO_NO_SHOW') return <CalendarDays size={18} />
  if (type.startsWith('REMINDER_')) return <Clock size={18} />
  if (type === 'REVIEW_CREATED' || type === 'REVIEW_REPLY') return <Star size={18} />
  return <HelpCircle size={18} />
}

function getIconBg(type: string) {
  if (type === 'WAITLIST_AVAILABLE') return 'bg-teal-500/10 text-teal-600'
  if (type === 'TIP_RECEIVED') return 'bg-green-500/10 text-green-600'
  if (type === 'REBOOK_REMINDER') return 'bg-violet-500/10 text-violet-600'
  if (type.startsWith('BOOKING_') || type === 'AUTO_NO_SHOW') return 'bg-primary/10 text-primary'
  if (type.startsWith('REMINDER_')) return 'bg-amber-500/10 text-amber-600'
  if (type === 'REVIEW_CREATED' || type === 'REVIEW_REPLY') return 'bg-yellow-500/10 text-yellow-600'
  return 'bg-blue-500/10 text-blue-600'
}

function formatRelativeTime(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime()
  const minutes = Math.floor(diff / 60_000)
  if (minutes < 1) return 'только что'
  if (minutes < 60) return `${minutes} мин`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} ч`
  const days = Math.floor(hours / 24)
  return `${days} д`
}

export function NotificationItem({ notification, onClick }: NotificationItemProps) {
  const iconBg = getIconBg(notification.type)
  const isUnread = !notification.read

  return (
    <button
      type="button"
      onClick={() => { track('notification_opened', { notificationId: notification.id, type: notification.type }); onClick(notification) }}
      className={cn(
        'flex w-full items-start gap-3 rounded-xl px-3 py-3 text-left transition-colors duration-[--duration-micro]',
        isUnread ? 'bg-primary/5' : 'hover:bg-muted',
      )}
    >
      <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', iconBg)}>
        {renderIcon(notification.type)}
      </div>
      <div className="min-w-0 flex-1">
        <div className={cn('text-sm', isUnread ? 'font-semibold' : 'font-medium')}>
          {notification.title}
        </div>
        <div className="truncate text-xs text-muted-foreground">
          {notification.body}
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className="text-[10px] text-muted-foreground">
          {formatRelativeTime(notification.createdAt)}
        </span>
        {isUnread && (
          <span className="h-2 w-2 rounded-full bg-primary" />
        )}
      </div>
    </button>
  )
}
