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
  // Collapsed from 7 fixed Tailwind palette families (teal/green/violet/amber/
  // yellow/blue-600, none of which flipped in dark) onto the theme-aware token
  // set: success / primary / warning / gold / info — all AA on the dark ground.
  if (type === 'WAITLIST_AVAILABLE') return 'bg-state-success/10 text-state-success'
  if (type === 'TIP_RECEIVED') return 'bg-state-success/10 text-state-success'
  if (type === 'REBOOK_REMINDER') return 'bg-primary/10 text-primary'
  if (type.startsWith('BOOKING_') || type === 'AUTO_NO_SHOW') return 'bg-primary/10 text-primary'
  if (type.startsWith('REMINDER_')) return 'bg-state-warning/10 text-state-warning'
  if (type === 'REVIEW_CREATED' || type === 'REVIEW_REPLY') return 'bg-surface-gold text-text-gold'
  return 'bg-state-info/10 text-state-info'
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
        'flex w-full items-start gap-3 rounded-xl px-3 py-3 text-left transition-colors',
        isUnread ? 'bg-primary/5' : 'hover:bg-surface-tinted',
      )}
    >
      <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', iconBg)}>
        {renderIcon(notification.type)}
      </div>
      <div className="min-w-0 flex-1">
        <div className={cn('text-sm', isUnread ? 'font-semibold' : 'font-medium')}>
          {notification.title}
        </div>
        <div className="truncate text-xs text-text-muted">
          {notification.body}
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className="text-2xs text-text-muted">
          {formatRelativeTime(notification.createdAt)}
        </span>
        {isUnread && (
          <span className="h-2 w-2 rounded-full bg-primary" />
        )}
      </div>
    </button>
  )
}
