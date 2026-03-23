'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { adminApi } from '@/lib/admin-api'
import { Skeleton } from '@/components/ui/skeleton'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'

const ACTIONS = [
  'CHANGE_USER_ROLE', 'CHANGE_USER_STATUS', 'CHANGE_PLATFORM_FEE',
  'TOGGLE_FEATURED', 'MODERATE_PORTFOLIO', 'MODERATE_REVIEW',
  'REVIEW_MODERATED', 'AUDIT_EXPORTED', 'TICKET_REPLY_ADDED',
]
const ENTITY_TYPES = ['USER', 'BOOKING', 'PAYMENT', 'TICKET', 'MASTER', 'REVIEW']

export default function AdminAuditPage() {
  const [page, setPage] = useState(0)
  const [size, setSize] = useState(50)
  const [action, setAction] = useState('')
  const [actorId, setActorId] = useState('')
  const [entityType, setEntityType] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const params = {
    page, size,
    ...(action ? { action } : {}),
    ...(actorId ? { actorId } : {}),
    ...(entityType ? { entityType } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  }

  const { data: events, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'audit', params],
    queryFn: () => adminApi.listAudit(params).then((r) => r.data.data ?? []),
  })

  const resetFilters = () => {
    setAction(''); setActorId(''); setEntityType('')
    setFrom(''); setTo(''); setPage(0)
  }

  const handleExport = async () => {
    try {
      const res = await adminApi.exportAuditCsv({ action: action || undefined, actorId: actorId || undefined, entityType: entityType || undefined, from: from || undefined, to: to || undefined })
      const blob = new Blob([res.data as BlobPart], { type: 'text/csv' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `audit-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(url)
    } catch { /* ignore */ }
  }

  if (isError && !events) return <QueryErrorCard onRetry={() => void refetch()} />

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Аудит</h1>
        <button onClick={handleExport} className="text-sm px-3 py-1.5 rounded-lg border hover:bg-muted transition-colors">
          Экспорт CSV
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-end">
        <select value={action} onChange={(e) => { setAction(e.target.value); setPage(0) }}
          className="rounded-lg border bg-background px-3 py-1.5 text-sm">
          <option value="">Все действия</option>
          {ACTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <select value={entityType} onChange={(e) => { setEntityType(e.target.value); setPage(0) }}
          className="rounded-lg border bg-background px-3 py-1.5 text-sm">
          <option value="">Все типы</option>
          {ENTITY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <input type="text" placeholder="Actor ID" value={actorId}
          onChange={(e) => { setActorId(e.target.value); setPage(0) }}
          className="rounded-lg border bg-background px-3 py-1.5 text-sm w-36" />
        <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(0) }}
          className="rounded-lg border bg-background px-3 py-1.5 text-sm" />
        <input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(0) }}
          className="rounded-lg border bg-background px-3 py-1.5 text-sm" />
        <button onClick={resetFilters} className="text-sm text-muted-foreground hover:text-foreground px-2 py-1.5">
          Сбросить
        </button>
      </div>

      <div className="rounded-2xl border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              {['Действие', 'Объект', 'Actor ID', 'IP', 'Причина', 'Время'].map((h) => (
                <th key={h} className="px-4 py-3 text-left font-medium text-muted-foreground">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading && Array.from({ length: 10 }).map((_, i) => (
              <tr key={i}>
                {Array.from({ length: 6 }).map((_, j) => (
                  <td key={j} className="px-4 py-3"><Skeleton className="h-4 w-24" /></td>
                ))}
              </tr>
            ))}
            {events?.map((e) => (
              <tr key={e.id} className="hover:bg-muted/30 transition-colors">
                <td className="px-4 py-3 font-medium">{e.action}</td>
                <td className="px-4 py-3 text-muted-foreground">
                  {e.entityType && (
                    <span>
                      <span className="font-medium text-foreground">{e.entityType}</span>
                      {e.entityId && <span className="ml-1 font-mono text-xs">{e.entityId.slice(0, 8)}…</span>}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                  {e.actorId ? e.actorId.slice(0, 8) + '…' : '—'}
                </td>
                <td className="px-4 py-3 text-muted-foreground">{e.ipAddress ?? '—'}</td>
                <td className="px-4 py-3 text-muted-foreground max-w-48">
                  {e.reason ? <span className="whitespace-pre-wrap line-clamp-2">{e.reason}</span> : '—'}
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  <div>
                    {new Date(e.createdAt).toLocaleString('ru-RU', {
                      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit',
                    })}
                    {e.requestId && (
                      <p className="font-mono text-[10px] text-muted-foreground/60 mt-0.5 select-all">
                        {e.requestId}
                      </p>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!isLoading && events?.length === 0 && (
          <div className="py-12 text-center text-muted-foreground">Событий пока нет</div>
        )}
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Размер:</span>
          {[25, 50, 100].map((s) => (
            <button key={s} onClick={() => { setSize(s); setPage(0) }}
              className={`px-2 py-0.5 rounded ${size === s ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground'}`}>
              {s}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-sm">
          <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}
            className="px-3 py-1 rounded-lg border disabled:opacity-30 hover:bg-muted transition-colors">
            ←
          </button>
          <span className="text-muted-foreground">Стр. {page + 1}</span>
          <button onClick={() => setPage((p) => p + 1)}
            disabled={!events || events.length < size}
            className="px-3 py-1 rounded-lg border disabled:opacity-30 hover:bg-muted transition-colors">
            →
          </button>
        </div>
      </div>
    </div>
  )
}
