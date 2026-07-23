'use client'

import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { Suspense } from 'react'
import { supportApi } from '@/lib/admin-api'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { Card } from '@/components/ui/card'
import { useFilterParams, stringCodec, numberCodec } from '@/hooks/useFilterParams'

const STATUS_LABEL: Record<string, string> = {
  OPEN: 'Открыт', IN_PROGRESS: 'В работе', RESOLVED: 'Решён', CLOSED: 'Закрыт',
}
const STATUSES = ['', 'OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']

function formatDateTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

function AdminTicketsContent() {
  const { filters, setFilter } = useFilterParams({
    codecs: { page: numberCodec(0), status: stringCodec('') },
  })
  const { page, status } = filters

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'tickets', page, status],
    queryFn: () =>
      supportApi.listTickets({ page, ...(status ? { status } : {}) }).then((r) => r.data.data ?? []),
  })

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Тикеты</h1>

      <div className="flex gap-1 overflow-x-auto rounded-xl bg-surface-tinted p-1">
        {STATUSES.map((s) => (
          <button
            key={s || 'all'}
            onClick={() => setFilter('status', s)}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium ${
              status === s ? 'bg-surface-base text-foreground shadow-sm' : 'text-text-muted hover:text-foreground'
            }`}
          >
            {s ? STATUS_LABEL[s] : 'Все'}
          </button>
        ))}
      </div>

      {isLoading && <div className="h-64 rounded-2xl motion-shimmer" />}
      {isError && !data && <QueryErrorCard onRetry={() => void refetch()} />}
      {data && data.length === 0 && <p className="text-sm text-text-muted">Тикетов нет</p>}

      {data && data.length > 0 && (
        <Card variant="flat" padding="none" className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-text-muted">
                <th className="text-left py-2 px-3 font-medium">Тема</th>
                <th className="text-left py-2 px-3 font-medium">Категория</th>
                <th className="text-left py-2 px-3 font-medium">Статус</th>
                <th className="text-right py-2 px-3 font-medium">Ответов</th>
                <th className="text-left py-2 px-3 font-medium">Обновлён</th>
              </tr>
            </thead>
            <tbody>
              {data.map((t) => (
                <tr key={t.id} className="border-b last:border-0 hover:bg-surface-tinted/50">
                  <td className="py-2.5 px-3 font-medium">
                    <Link href={`/admin/tickets/${t.id}`} className="hover:underline">
                      {t.subject || t.lastReplyPreview || `Тикет ${t.id.slice(0, 8)}`}
                    </Link>
                    {t.severity === 'SAFETY' && <span className="ml-2 text-xs text-state-error">SAFETY</span>}
                  </td>
                  <td className="py-2.5 px-3 text-text-muted">{t.category}</td>
                  <td className="py-2.5 px-3">{STATUS_LABEL[t.status] ?? t.status}</td>
                  <td className="py-2.5 px-3 text-right text-text-muted">{t.replyCount}</td>
                  <td className="py-2.5 px-3 text-text-muted">{formatDateTime(t.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <div className="flex items-center gap-3 text-sm">
        <button
          onClick={() => setFilter('page', Math.max(0, page - 1))}
          disabled={page === 0}
          className="rounded-lg border px-3 py-1.5 disabled:opacity-40"
        >
          ← Назад
        </button>
        <span className="text-text-muted">Стр. {page + 1}</span>
        <button
          onClick={() => setFilter('page', page + 1)}
          disabled={!data || data.length < 20}
          className="rounded-lg border px-3 py-1.5 disabled:opacity-40"
        >
          Вперёд →
        </button>
      </div>
    </div>
  )
}

export default function AdminTicketsPage() {
  return (
    <Suspense fallback={<div className="p-4" />}>
      <AdminTicketsContent />
    </Suspense>
  )
}
