'use client'

import { useState, useRef, useEffect } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { TicketStatusBadge } from './TicketStatusBadge'
import { CalendarDays, Send } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { TicketDetail as TicketDetailType } from '@/types/api'

const ROLE_LABEL: Record<string, string> = {
  CLIENT: 'Клиент',
  MASTER: 'Мастер',
  SUPPORT: 'Поддержка',
  ADMIN: 'Админ',
}

interface Props {
  detail: TicketDetailType
  onReply: (message: string, isInternal: boolean) => Promise<unknown>
  isReplying: boolean
  isStaff?: boolean
}

export function TicketDetail({ detail, onReply, isReplying, isStaff }: Props) {
  const { ticket, replies, booking } = detail
  const [message, setMessage] = useState('')
  const [isInternal, setIsInternal] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [replies.length])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!message.trim()) return
    try {
      await onReply(message.trim(), isInternal)
      setMessage('')
      setIsInternal(false)
    } catch {
      // keep message + internal flag for retry
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="space-y-3 mb-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold truncate">{ticket.subject || 'Обращение'}</h2>
          <TicketStatusBadge status={ticket.status} />
        </div>

        {/* State banners */}
        {ticket.status === 'RESOLVED' && (
          <div data-testid="resolved-banner" className="rounded-xl bg-state-success/10 border border-state-success/20 px-4 py-3 text-sm text-state-success">
            Обращение решено. Если проблема не решена, просто ответьте — мы снова откроем его.
          </div>
        )}
        {ticket.status === 'CLOSED' && (
          <div className="rounded-xl bg-surface-tinted px-4 py-3 text-sm text-text-muted">
            Обращение закрыто
          </div>
        )}
        {ticket.waitingFor === 'SUPPORT' && ticket.status !== 'RESOLVED' && ticket.status !== 'CLOSED' && (
          <div className="rounded-xl bg-state-warning/10 border border-state-warning/20 px-4 py-3 text-sm text-state-warning">
            Ожидание ответа поддержки
          </div>
        )}
        {ticket.waitingFor === 'USER' && (
          <div className="rounded-xl bg-state-info/10 border border-state-info/20 px-4 py-3 text-sm text-state-info">
            Поддержка ответила — ваш ход
          </div>
        )}

        {/* Booking context */}
        {booking && (
          <div data-testid="booking-context" className="rounded-xl border bg-surface-tinted p-3 flex items-center gap-3 text-sm">
            <CalendarDays size={16} className="text-text-muted shrink-0" />
            <div className="min-w-0">
              <p className="font-medium truncate">{booking.serviceTitle} — {booking.masterName}</p>
              <p className="text-xs text-text-muted">
                {new Date(booking.startsAt).toLocaleString('ru-RU', {
                  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
                })}
                {' · '}{booking.status}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Reply thread */}
      <div className="flex-1 overflow-y-auto space-y-3 mb-4">
        {replies.map((reply) => {
          const isAuthor = reply.authorRole === 'CLIENT' || reply.authorRole === 'MASTER'
          const isInternalNote = reply.internal

          return (
            <div
              key={reply.id}
              data-testid="reply-item"
              className={cn(
                'max-w-[85%] rounded-2xl px-4 py-3',
                isInternalNote
                  ? 'border-2 border-dashed border-state-warning/30 bg-state-warning/10'
                  : isAuthor
                    ? 'ml-auto bg-primary text-primary-foreground'
                    : 'bg-surface-tinted',
              )}
            >
              {isInternalNote && (
                <span className="text-2xs font-semibold uppercase text-state-warning mb-1 block">Внутренняя заметка</span>
              )}
              {!isAuthor && !isInternalNote && (
                <Badge variant="outline" className="mb-1 text-2xs">
                  {ROLE_LABEL[reply.authorRole] ?? reply.authorRole}
                  {reply.authorName && ` · ${reply.authorName}`}
                </Badge>
              )}
              <p className="text-sm whitespace-pre-wrap">{reply.message}</p>
              <p className={cn(
                'text-2xs mt-1',
                isAuthor && !isInternalNote ? 'text-primary-foreground/60' : 'text-text-muted',
              )}>
                {new Date(reply.createdAt).toLocaleString('ru-RU', {
                  hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short',
                })}
              </p>
            </div>
          )
        })}
        <div ref={endRef} />
      </div>

      {/* Reply input */}
      {ticket.status !== 'CLOSED' && (
        <form onSubmit={handleSubmit} className="border-t pt-3 space-y-2">
          {isStaff && (
            <label htmlFor="ticket-internal-checkbox" className="flex items-center gap-2 text-xs text-text-muted">
              <input
                id="ticket-internal-checkbox"
                aria-label="Внутренняя заметка"
                type="checkbox"
                checked={isInternal}
                onChange={(e) => setIsInternal(e.target.checked)}
                className="rounded"
              />
              Внутренняя заметка
            </label>
          )}
          <div className="flex gap-2">
            <textarea
              aria-label="Текст ответа"
              data-testid="reply-input"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Напишите сообщение..."
              rows={2}
              className="flex-1 rounded-xl border border-input bg-surface-base px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary resize-none"
            />
            <Button
              type="submit"
              size="icon"
              className="shrink-0 rounded-xl h-auto"
              disabled={isReplying || !message.trim()}
            >
              <Send size={16} />
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}
