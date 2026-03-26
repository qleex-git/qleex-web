'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { adminApi } from '@/lib/admin-api'
import { Button } from '@/components/ui/button'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { DataSurface } from '@/components/shared/DataSurface'
import { MobileDataCard } from '@/components/shared/MobileDataCard'
import { FilterDrawer } from '@/components/shared/FilterDrawer'
import { PageHeader } from '@/components/layout/PageHeader'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { CopyIdButton } from '@/components/admin/CopyIdButton'
import { Download, Shield, Clock, Globe } from 'lucide-react'

const ACTIONS = [
  'CHANGE_USER_ROLE', 'CHANGE_USER_STATUS', 'CHANGE_PLATFORM_FEE',
  'TOGGLE_FEATURED', 'MODERATE_PORTFOLIO', 'MODERATE_REVIEW',
  'REVIEW_MODERATED', 'AUDIT_EXPORTED', 'TICKET_REPLY_ADDED',
]
const ENTITY_TYPES = ['USER', 'BOOKING', 'PAYMENT', 'TICKET', 'MASTER', 'REVIEW']

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AuditEvent = any

export default function AdminAuditPage() {
  const [page, setPage] = useState(0)
  const [size, setSize] = useState(50)
  const [action, setAction] = useState('')
  const [actorId, setActorId] = useState('')
  const [selectedEvent, setSelectedEvent] = useState<AuditEvent | null>(null)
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

  const activeFilterCount = [action, actorId, entityType, from, to].filter(Boolean).length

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

  const filterContent = (
    <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:gap-3">
      <select value={action} onChange={(e) => { setAction(e.target.value); setPage(0) }}
        className="w-full md:w-auto rounded-lg border bg-background px-3 py-1.5 text-sm">
        <option value="">Все действия</option>
        {ACTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
      </select>
      <select value={entityType} onChange={(e) => { setEntityType(e.target.value); setPage(0) }}
        className="w-full md:w-auto rounded-lg border bg-background px-3 py-1.5 text-sm">
        <option value="">Все типы</option>
        {ENTITY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
      </select>
      <input type="text" placeholder="Actor ID" value={actorId}
        onChange={(e) => { setActorId(e.target.value); setPage(0) }}
        className="w-full md:w-36 rounded-lg border bg-background px-3 py-1.5 text-sm" />
      <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(0) }}
        className="w-full md:w-auto rounded-lg border bg-background px-3 py-1.5 text-base" />
      <input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(0) }}
        className="w-full md:w-auto rounded-lg border bg-background px-3 py-1.5 text-base" />
      {activeFilterCount > 0 && (
        <button onClick={resetFilters} className="text-sm text-muted-foreground hover:text-foreground px-2 py-1.5">Сбросить</button>
      )}
    </div>
  )

  const pagination = (events && events.length > 0) ? (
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
          className="px-3 py-1 rounded-lg border disabled:opacity-30 hover:bg-muted transition-colors duration-[--duration-micro]">←</button>
        <span className="text-muted-foreground">Стр. {page + 1}</span>
        <button onClick={() => setPage((p) => p + 1)} disabled={!events || events.length < size}
          className="px-3 py-1 rounded-lg border disabled:opacity-30 hover:bg-muted transition-colors duration-[--duration-micro]">→</button>
      </div>
    </div>
  ) : undefined

  return (
    <div className="space-y-4">
      <PageHeader
        title="Аудит"
        actions={
          <Button variant="outline" size="sm" className="rounded-xl gap-1.5" onClick={handleExport}>
            <Download size={14} /> Экспорт CSV
          </Button>
        }
      />

      <DataSurface
        items={events ?? []}
        isLoading={isLoading}
        emptyState={<div className="py-12 text-center text-muted-foreground">Событий пока нет</div>}
        toolbar={<FilterDrawer activeCount={activeFilterCount} onReset={resetFilters}>{filterContent}</FilterDrawer>}
        density="compact"
        ariaLabel="Аудит"
        pagination={pagination}
        renderCard={(e) => (
          <MobileDataCard
            key={e.id}
            title={e.action}
            subtitle={e.entityType ? `${e.entityType} ${e.entityId?.slice(0, 8) ?? ''}…` : undefined}
            metadata={[
              { icon: Shield, label: e.actorId ? e.actorId.slice(0, 8) + '…' : 'System' },
              { icon: Clock, label: new Date(e.createdAt).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) },
              ...(e.reason ? [{ label: e.reason.slice(0, 40) }] : []),
            ]}
            onClick={() => setSelectedEvent(e)}
          />
        )}
        renderTable={() => (
          <div className="rounded-2xl border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-secondary/50">
                <tr>
                  {['Действие', 'Объект', 'Actor ID', 'IP', 'Причина', 'Время'].map((h) => (
                    <th key={h} className="px-3 py-2 text-left font-medium text-xs text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {(events ?? []).map((e) => (
                  <tr key={e.id} className="hover:bg-muted/30 transition-colors duration-[--duration-micro]">
                    <td className="px-3 py-2 font-medium text-sm">{e.action}</td>
                    <td className="px-3 py-2 text-muted-foreground text-sm">
                      {e.entityType && <><span className="font-medium text-foreground">{e.entityType}</span>{e.entityId && <span className="ml-1 font-mono text-xs">{e.entityId.slice(0, 8)}…</span>}</>}
                    </td>
                    <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{e.actorId ? e.actorId.slice(0, 8) + '…' : '—'}</td>
                    <td className="px-3 py-2 text-muted-foreground text-sm">{e.ipAddress ?? '—'}</td>
                    <td className="px-3 py-2 text-muted-foreground text-sm max-w-48">{e.reason ? <span className="line-clamp-2">{e.reason}</span> : '—'}</td>
                    <td className="px-3 py-2 text-muted-foreground text-sm">
                      {new Date(e.createdAt).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      />

      {/* Audit event detail sheet */}
      <ResponsiveSheet
        open={!!selectedEvent}
        onOpenChange={(open) => { if (!open) setSelectedEvent(null) }}
        title={selectedEvent?.action ?? 'Событие'}
        context="audit-detail"
      >
        {selectedEvent && (
          <div className="space-y-4 px-1">
            {selectedEvent.entityType && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">Объект</p>
                <p className="text-sm font-medium">{selectedEvent.entityType}</p>
                {selectedEvent.entityId && (
                  <div className="flex items-center gap-2 mt-1">
                    <code className="text-xs font-mono text-muted-foreground break-all">{selectedEvent.entityId}</code>
                    <CopyIdButton id={selectedEvent.entityId} />
                  </div>
                )}
              </div>
            )}
            <div>
              <p className="text-xs text-muted-foreground mb-1">Кто выполнил</p>
              {selectedEvent.actorId ? (
                <div className="flex items-center gap-2">
                  <code className="text-xs font-mono text-muted-foreground break-all">{selectedEvent.actorId}</code>
                  <CopyIdButton id={selectedEvent.actorId} />
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">System</p>
              )}
              {selectedEvent.ipAddress && (
                <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                  <Globe className="h-3 w-3" /> {selectedEvent.ipAddress}
                </p>
              )}
            </div>
            {selectedEvent.reason && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">Причина</p>
                <p className="text-sm whitespace-pre-wrap">{selectedEvent.reason}</p>
              </div>
            )}
            <div>
              <p className="text-xs text-muted-foreground mb-1">Время</p>
              <p className="text-sm">
                {new Date(selectedEvent.createdAt).toLocaleString('ru-RU', {
                  day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit',
                })}
              </p>
              {selectedEvent.requestId && (
                <div className="flex items-center gap-2 mt-1">
                  <code className="text-[10px] font-mono text-muted-foreground break-all">{selectedEvent.requestId}</code>
                  <CopyIdButton id={selectedEvent.requestId} />
                </div>
              )}
            </div>
          </div>
        )}
      </ResponsiveSheet>
    </div>
  )
}
