'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi, handleStaffError } from '@/lib/admin-api'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { AccessDenied } from '@/components/admin/AccessDenied'
import { Button } from '@/components/ui/button'
import { useFilterParams, stringCodec, numberCodec } from '@/hooks/useFilterParams'
import { useAuthStore } from '@/stores/auth'
import { hasPermission } from '@/lib/permissions'
import { toast } from 'sonner'

const STATUS_LABEL: Record<string, string> = {
  OPEN: 'Открыта', REVIEWED: 'Просмотрена', ACTIONED: 'Меры приняты', DISMISSED: 'Отклонена',
}
const STATUSES = ['', 'OPEN', 'REVIEWED', 'ACTIONED', 'DISMISSED']
// Reports an admin can still act on (not yet in a terminal state).
const ACTIONABLE = new Set(['OPEN', 'REVIEWED'])

function formatDateTime(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

function AbuseReportsContent() {
  const qc = useQueryClient()
  const role = useAuthStore((s) => s.user?.role ?? '')
  const allowed = hasPermission(role, 'VIEW_USERS')
  const [pendingId, setPendingId] = useState<string | null>(null)

  const { filters, setFilter } = useFilterParams({
    codecs: { page: numberCodec(0), status: stringCodec('OPEN') },
  })
  const { page, status } = filters

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'abuse-reports', page, status],
    queryFn: () => adminApi.listAbuseReports({ page, ...(status ? { status } : {}) }).then((r) => r.data.data),
    enabled: allowed,
  })

  const act = useMutation({
    mutationFn: ({ id, newStatus }: { id: string; newStatus: string }) => adminApi.actionAbuseReport(id, newStatus),
    onMutate: ({ id }) => setPendingId(id),
    onSuccess: () => { toast.success('Обновлено'); qc.invalidateQueries({ queryKey: ['admin', 'abuse-reports'] }); qc.invalidateQueries({ queryKey: ['admin', 'moderation-queue'] }) },
    onError: handleStaffError,
    onSettled: () => setPendingId(null),
  })

  if (!allowed) return <AccessDenied />

  const size = data?.size ?? 50
  const hasNext = data ? (page + 1) * size < data.totalElements : false

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Жалобы</h1>

      <div className="flex gap-1 overflow-x-auto rounded-xl bg-surface-tinted p-1">
        {STATUSES.map((s) => (
          <button key={s || 'all'} type="button" aria-pressed={status === s} onClick={() => setFilter('status', s)}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium ${status === s ? 'bg-surface-base text-foreground shadow-sm' : 'text-text-muted hover:text-foreground'}`}>
            {s ? STATUS_LABEL[s] : 'Все'}
          </button>
        ))}
      </div>

      {isLoading && <div className="h-64 rounded-2xl motion-shimmer" />}
      {isError && !data && <QueryErrorCard onRetry={() => void refetch()} />}
      {data && data.items.length === 0 && <p className="text-sm text-text-muted">Жалоб нет</p>}

      {data && data.items.length > 0 && (
        <div className="space-y-2">
          {data.items.map((r) => (
            <div key={r.id} className="rounded-2xl border bg-white p-3">
              <div className="flex flex-wrap items-center gap-2 text-sm text-text-muted">
                <span className="font-medium text-foreground">{r.targetType}</span>
                <span>· {STATUS_LABEL[r.status] ?? r.status}</span>
                <span>· {formatDateTime(r.createdAt)}</span>
                {r.targetUserId && <Link href={`/admin/users/${r.targetUserId}`} className="font-mono text-xs hover:underline">{r.targetUserId.slice(0, 8)}…</Link>}
              </div>
              <p className="mt-1.5 text-sm whitespace-pre-wrap">{r.reason}</p>
              {ACTIONABLE.has(r.status) && (
                <div className="mt-2 flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => act.mutate({ id: r.id, newStatus: 'ACTIONED' })} disabled={pendingId === r.id}>Меры приняты</Button>
                  <Button size="sm" variant="outline" onClick={() => act.mutate({ id: r.id, newStatus: 'DISMISSED' })} disabled={pendingId === r.id}>Отклонить</Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-3 text-sm">
        <button type="button" onClick={() => setFilter('page', Math.max(0, page - 1))} disabled={page === 0} className="rounded-lg border px-3 py-1.5 disabled:opacity-40">← Назад</button>
        <span className="text-text-muted">Стр. {page + 1}</span>
        <button type="button" onClick={() => setFilter('page', page + 1)} disabled={!hasNext} className="rounded-lg border px-3 py-1.5 disabled:opacity-40">Вперёд →</button>
      </div>
    </div>
  )
}

export default function AbuseReportsPage() {
  return (
    <Suspense fallback={<div className="p-4" />}>
      <AbuseReportsContent />
    </Suspense>
  )
}
