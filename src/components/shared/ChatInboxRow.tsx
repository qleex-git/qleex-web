'use client'

import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar'
import { formatInboxTime, initials, formatDateShort } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { ChatInboxRow as Row } from '@/types/api'

const STATUS_LABEL: Record<string, string> = {
  PENDING: 'Ожидает',
  CONFIRMED: 'Подтверждена',
  CLIENT_ARRIVED: 'Клиент пришёл',
  COMPLETED: 'Завершена',
  CANCELLED: 'Отменена',
  NO_SHOW: 'Неявка',
}

interface ChatInboxRowProps {
  row: Row
  onOpen: (row: Row) => void
}

/**
 * One conversation in the inbox. Shows the peer, a booking subtitle (service + date) so
 * two bookings with the same master are unmistakable, the last-message preview, a relative
 * time, and an unread pill. Unread rows are emphasised (bold).
 */
export function ChatInboxRow({ row, onOpen }: ChatInboxRowProps) {
  const hasUnread = row.unreadCount > 0
  const preview = row.lastMessagePreview
    ? (row.lastMessageIsMine ? `Вы: ${row.lastMessagePreview}` : row.lastMessagePreview)
    : 'Нет сообщений'
  const subtitle = `${row.serviceName} · ${formatDateShort(row.startsAt)}`

  return (
    <button
      type="button"
      onClick={() => onOpen(row)}
      className={cn(
        'flex w-full items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-surface-tinted',
        hasUnread && 'bg-surface-tinted/50',
      )}
      data-testid="chat-inbox-row"
    >
      <Avatar className="size-12 shrink-0">
        {row.peerAvatarUrl && <AvatarImage src={row.peerAvatarUrl} alt={row.peerName ?? ''} />}
        <AvatarFallback>{initials(row.peerName ?? '?')}</AvatarFallback>
      </Avatar>

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className={cn('truncate text-sm', hasUnread ? 'font-semibold text-text' : 'font-medium text-text')}>
            {row.peerName ?? 'Пользователь'}
          </span>
          {row.lastMessageAt && (
            <span className="shrink-0 text-xs text-text-muted">{formatInboxTime(row.lastMessageAt)}</span>
          )}
        </div>
        <p className="truncate text-xs text-text-muted">{subtitle}</p>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <span className={cn('truncate text-sm', hasUnread ? 'font-medium text-text' : 'text-text-muted')}>
            {preview}
          </span>
          {hasUnread && (
            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-white">
              {row.unreadCount > 99 ? '99+' : row.unreadCount}
            </span>
          )}
        </div>
      </div>
    </button>
  )
}

export { STATUS_LABEL as CHAT_STATUS_LABEL }
