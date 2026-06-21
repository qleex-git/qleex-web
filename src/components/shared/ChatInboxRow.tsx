'use client'

import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
} from '@/components/ui/dropdown-menu'
import { MoreVertical, Pin, BellOff, Archive, Ban } from 'lucide-react'
import { formatInboxTime, initials, formatDateShort } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { ChatInboxRow as Row } from '@/types/api'

export type InboxAction = 'mute' | 'pin' | 'archive' | 'block' | 'unblock'

interface ChatInboxRowProps {
  row: Row
  archivedView?: boolean
  onOpen: (row: Row) => void
  onAction: (row: Row, action: InboxAction) => void
}

/**
 * One conversation in the inbox: peer, a booking subtitle (service + date) so two bookings
 * with the same master are unmistakable, last-message preview, relative time, unread pill,
 * and pin/mute indicators. The kebab menu toggles mute / pin / archive.
 */
export function ChatInboxRow({ row, archivedView, onOpen, onAction }: ChatInboxRowProps) {
  const hasUnread = row.unreadCount > 0 && !row.blocked
  const preview = row.blocked
    ? 'Заблокировано'
    : row.lastMessagePreview
      ? (row.lastMessageIsMine ? `Вы: ${row.lastMessagePreview}` : row.lastMessagePreview)
      : 'Нет сообщений'
  // Booking rows show "service · date"; a pair-chat (bookingless) row has none of that.
  const subtitle = row.serviceName
    ? `${row.serviceName}${row.startsAt ? ` · ${formatDateShort(row.startsAt)}` : ''}`
    : null

  return (
    <div className={cn('relative flex items-center', hasUnread && 'bg-surface-tinted/50')} data-testid="chat-inbox-row">
      <button
        type="button"
        onClick={() => onOpen(row)}
        className="flex min-w-0 flex-1 items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-surface-tinted"
      >
        <Avatar className="size-12 shrink-0">
          {row.peerAvatarUrl && <AvatarImage src={row.peerAvatarUrl} alt={row.peerName ?? ''} />}
          <AvatarFallback>{initials(row.peerName ?? '?')}</AvatarFallback>
        </Avatar>

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1">
              {row.pinned && <Pin className="size-3 shrink-0 text-text-muted" />}
              <span className={cn('truncate text-sm', hasUnread ? 'font-semibold text-text' : 'font-medium text-text')}>
                {row.peerName ?? 'Пользователь'}
              </span>
              {row.muted && <BellOff className="size-3 shrink-0 text-text-muted" />}
            </span>
            {row.lastMessageAt && (
              <span className="shrink-0 text-xs text-text-muted">{formatInboxTime(row.lastMessageAt)}</span>
            )}
          </div>
          {subtitle && <p className="truncate text-xs text-text-muted">{subtitle}</p>}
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

      {/* Mute/pin/archive/block work for booking and bookingless rows alike (backend resolves the
          path id as a booking-id or a thread-id). */}
      <DropdownMenu>
        <DropdownMenuTrigger
          className="mr-1 shrink-0 rounded-full p-2 text-text-muted hover:bg-surface-tinted"
          aria-label="Действия"
          data-testid="chat-row-actions"
        >
          <MoreVertical className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => onAction(row, 'pin')}>
            <Pin className="size-4" /> {row.pinned ? 'Открепить' : 'Закрепить'}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onAction(row, 'mute')}>
            <BellOff className="size-4" /> {row.muted ? 'Включить уведомления' : 'Без уведомлений'}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onAction(row, 'archive')}>
            <Archive className="size-4" /> {archivedView ? 'Вернуть из архива' : 'В архив'}
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => onAction(row, row.blocked ? 'unblock' : 'block')}
            className={row.blocked ? undefined : 'text-state-error focus:text-state-error'}
          >
            <Ban className="size-4" /> {row.blocked ? 'Разблокировать' : 'Заблокировать'}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

export const CHAT_STATUS_LABEL: Record<string, string> = {
  PENDING: 'Ожидает', CONFIRMED: 'Подтверждена', CLIENT_ARRIVED: 'Клиент пришёл',
  COMPLETED: 'Завершена', CANCELLED: 'Отменена', NO_SHOW: 'Неявка',
}
