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
    <span className="text-xs text-muted-foreground">Закрыто</span>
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

interface TicketListProps {
  tickets: SupportTicket[]
  onSelect: (id: string) => void
}

export function TicketList({ tickets, onSelect }: TicketListProps) {
  if (tickets.length === 0) {
    return (
      <div data-testid="tickets-empty" className="flex flex-col items-center justify-center py-16 text-center">
        <MessageSquare size={40} className="text-muted-foreground/40 mb-3" />
        <p className="text-muted-foreground">У вас пока нет обращений</p>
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
          className="w-full text-left rounded-2xl border border-border bg-card p-4 hover:bg-muted/40 transition-colors duration-[--duration-micro]"
        >
          <div className="flex items-start justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="outline" className={ticket.type === 'COMPLAINT' ? 'bg-red-500/10 text-red-600 border-red-500/20' : 'bg-blue-500/10 text-blue-600 border-blue-500/20'}>
                {ticket.type === 'COMPLAINT' ? 'Жалоба' : 'Вопрос'}
              </Badge>
              <span className="text-xs text-muted-foreground">{CATEGORY_LABEL[ticket.category] ?? ticket.category}</span>
            </div>
            <TicketStatusBadge status={ticket.status} />
          </div>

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
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>{ticket.replyCount} отв.</span>
              {ticket.updatedAt && <span>{timeAgo(ticket.updatedAt)}</span>}
            </div>
          </div>
        </button>
      ))}
    </div>
  )
}
