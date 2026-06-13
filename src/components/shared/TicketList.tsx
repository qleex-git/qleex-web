'use client'

import { Badge } from '@/components/ui/badge'
import { TicketStatusBadge } from './TicketStatusBadge'
import { MessageSquare } from 'lucide-react'
import type { SupportTicket } from '@/types/api'

const CATEGORY_LABEL: Record<string, string> = {
  PAYMENT: 'Оплата',
  NO_SHOW: 'Неявка',
  QUALITY: 'Качество',
  LATENESS: 'Опоздание',
  TECHNICAL: 'Технический',
  SAFETY: 'Безопасность',
  ACCOUNT: 'Аккаунт',
  OTHER: 'Другое',
}

function WaitingState({ ticket }: { ticket: SupportTicket }) {
  if (ticket.waitingFor === 'SUPPORT') {
    return (
      <span className="flex items-center gap-1.5 text-xs text-yellow-600">
        <span className="h-1.5 w-1.5 rounded-full bg-yellow-500" />
        Ждём ответ поддержки
      </span>
    )
  }
  if (ticket.waitingFor === 'USER') {
    return (
      <span className="flex items-center gap-1.5 text-xs text-green-600">
        <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
        Поддержка ответила
      </span>
    )
  }
  if (ticket.status === 'RESOLVED') {
    return (
      <span className="flex items-center gap-1.5 text-xs text-green-600">
        <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
        Решено
      </span>
    )
  }
  return (
    <span className="text-xs text-text-muted">Закрыто</span>
  )
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 60) return `${mins} мин`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} ч`
  const days = Math.floor(hours / 24)
  return `${days} д`
}

const AUTHOR_ROLE_LABEL: Record<string, string> = {
  CLIENT: 'Клиент',
  MASTER: 'Мастер',
  SUPPORT: 'Поддержка',
  FINANCE: 'Финансы',
  ADMIN: 'Админ',
  SUPER_ADMIN: 'Админ',
}

interface TicketListProps {
  tickets: SupportTicket[]
  onSelect: (id: string) => void
  /** Show who opened each ticket (name + role badge). For the support inbox, where
   *  master and client tickets share one list and must be told apart at a glance. */
  showAuthor?: boolean
  /** When set, the empty state shows a centered "Создать обращение" button. */
  onCreate?: () => void
}

export function TicketList({ tickets, onSelect, showAuthor, onCreate }: TicketListProps) {
  if (tickets.length === 0) {
    return (
      <div data-testid="tickets-empty" className="flex flex-col items-center justify-center py-16 text-center">
        <MessageSquare size={40} className="text-text-muted/40 mb-3" />
        <p className="text-text-muted">У вас пока нет обращений</p>
        {onCreate && (
          <button
            type="button"
            onClick={onCreate}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-[14px] font-semibold text-white shadow-sm transition-all hover:bg-primary/90 active:scale-[0.99]"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
            Создать обращение
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {tickets.map((ticket) => (
        <button
          key={ticket.id}
          data-testid="ticket-item"
          onClick={() => onSelect(ticket.id)}
          className="w-full text-left rounded-2xl border bg-white p-4 hover:bg-surface-tinted transition-colors"
        >
          <div className="flex items-start justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="outline" className={ticket.type === 'COMPLAINT' ? 'bg-red-500/10 text-red-600 border-red-500/20' : 'bg-blue-500/10 text-blue-600 border-blue-500/20'}>
                {ticket.type === 'COMPLAINT' ? 'Жалоба' : 'Вопрос'}
              </Badge>
              {showAuthor && (
                <Badge
                  variant="outline"
                  className={ticket.authorRole === 'MASTER'
                    ? 'bg-primary/10 text-primary border-primary/20'
                    : 'bg-surface-tinted text-text-muted border-border-rest'}
                >
                  {AUTHOR_ROLE_LABEL[ticket.authorRole] ?? ticket.authorRole}
                </Badge>
              )}
              <span className="text-xs text-text-muted">{CATEGORY_LABEL[ticket.category] ?? ticket.category}</span>
            </div>
            <TicketStatusBadge status={ticket.status} />
          </div>

          {showAuthor && ticket.authorName && (
            <p className="text-xs text-text-muted mb-1">{ticket.authorName}</p>
          )}

          <p className="text-sm font-medium truncate mb-1">
            {ticket.subject || ticket.lastReplyPreview || 'Без темы'}
          </p>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <WaitingState ticket={ticket} />
              {ticket.hasUnreadStaffReply && (
                <span data-testid="unread-dot" className="h-2 w-2 rounded-full bg-blue-500" />
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-text-muted">
              <span>{ticket.replyCount} отв.</span>
              {ticket.updatedAt && <span>{timeAgo(ticket.updatedAt)}</span>}
            </div>
          </div>
        </button>
      ))}
    </div>
  )
}
