'use client'

import { use } from 'react'
import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { supportApi } from '@/lib/admin-api'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { EmptyState } from '@/components/shared/EmptyState'

const STATUS_LABEL: Record<string, string> = {
  OPEN: 'Открыт', IN_PROGRESS: 'В работе', RESOLVED: 'Решён', CLOSED: 'Закрыт',
}
const ROLE_LABEL: Record<string, string> = {
  CLIENT: 'Клиент', MASTER: 'Мастер', SUPPORT: 'Саппорт', ADMIN: 'Админ', FINANCE: 'Финансы', SUPER_ADMIN: 'Супер-админ',
}

function formatDateTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export default function AdminTicketDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'ticket', id],
    queryFn: () => supportApi.getTicket(id).then((r) => r.data.data),
    enabled: !!id,
  })

  if (isLoading) return <div className="h-96 rounded-2xl motion-shimmer" />
  if (isError && !data) return <QueryErrorCard onRetry={() => void refetch()} />
  if (!data) return <EmptyState size="inline" title="Нет данных" />

  const { ticket, replies } = data

  return (
    <div className="space-y-5 max-w-3xl">
      <Link href="/admin/tickets" className="flex items-center gap-1 text-sm text-text-muted hover:text-foreground w-fit">
        <ChevronLeft size={16} /> Тикеты
      </Link>

      <div>
        <h1 className="text-xl font-bold">{ticket.subject || `Тикет ${ticket.id.slice(0, 8)}`}</h1>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-text-muted">
          <span>{STATUS_LABEL[ticket.status] ?? ticket.status}</span>
          <span>· {ticket.category}</span>
          <span>· {ticket.type}</span>
          {ticket.severity === 'SAFETY' && <span className="text-state-error font-medium">· SAFETY</span>}
          <span>· {ROLE_LABEL[ticket.authorRole] ?? ticket.authorRole} {ticket.authorName ?? ''}</span>
        </div>
      </div>

      <div className="space-y-3">
        {replies.length === 0 && <p className="text-sm text-text-muted">Сообщений нет</p>}
        {replies.map((r) => (
          <div
            key={r.id}
            className={`rounded-2xl border p-3 ${r.internal ? 'border-state-warning/30 bg-state-warning/10' : 'bg-card'}`}
          >
            <div className="flex items-center gap-2 text-sm">
              <span className="font-medium">{ROLE_LABEL[r.authorRole] ?? r.authorRole}</span>
              {r.authorName && <span className="text-text-muted">{r.authorName}</span>}
              <span className="text-xs text-text-muted">{formatDateTime(r.createdAt)}</span>
              {r.internal && (
                <span className="ml-auto text-xs font-medium text-state-warning">внутренняя заметка</span>
              )}
            </div>
            <p className="mt-1.5 text-sm whitespace-pre-wrap">{r.message}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
