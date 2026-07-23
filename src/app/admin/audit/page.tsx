'use client'

import { Suspense, useMemo, useState } from 'react'
import { useFilterParams, stringCodec, numberCodec } from '@/hooks/useFilterParams'
import { useQuery } from '@tanstack/react-query'
import { adminApi, handleStaffError } from '@/lib/admin-api'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { DataSurface } from '@/components/shared/DataSurface'
import { EmptyState } from '@/components/shared/EmptyState'
import { MobileDataCard } from '@/components/shared/MobileDataCard'
import { FilterDrawer } from '@/components/shared/FilterDrawer'
import { PageHeader } from '@/components/layout/PageHeader'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { AuditEventDetail } from '@/components/admin/AuditEventDetail'
import { Download, Shield, Clock, Search } from 'lucide-react'
import type { AuditEvent } from '@/types/admin'
import { classifyAction, humanizeAction, CATEGORY_BADGE, SEVERITY_DOT, CATEGORY_LABEL, type AuditCategory } from '@/lib/audit-taxonomy'

const ENTITY_TYPES = ['USER', 'BOOKING', 'PAYMENT', 'TICKET', 'MASTER', 'MASTER_PROFILE', 'REVIEW', 'PAYOUT', 'AUDIT_LOG']

// Date quick-presets: value = days back from today (0 = today only).
const DATE_PRESETS: { label: string; days: number }[] = [
  { label: 'Сегодня', days: 0 },
  { label: '7 дней', days: 7 },
  { label: '30 дней', days: 30 },
]

function isoDay(offsetDays: number): string {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() - offsetDays)
  return d.toISOString().slice(0, 10)
}

// Hoisted so the object identity is stable — an inline codecs map would recreate
// every render and defeat the memoization inside useFilterParams.
const AUDIT_CODECS = {
  page: numberCodec(0),
  size: numberCodec(50),
  q: stringCodec(''),
  action: stringCodec(''),
  actorId: stringCodec(''),
  entityType: stringCodec(''),
  entityId: stringCodec(''),
  from: stringCodec(''),
  to: stringCodec(''),
  refKey: stringCodec(''),
  refId: stringCodec(''),
}
const AUDIT_DEBOUNCE_KEYS = ['q', 'actorId', 'entityId'] as const

// Russian labels for the metadata-reference pivot chip (mirrors the backend KNOWN_REF_KEYS).
const REF_KEY_LABELS: Record<string, string> = {
  clientId: 'Клиент', survivorId: 'Клиент',
  serviceId: 'Услуга', masterId: 'Мастер',
  bookingId: 'Бронь', oldBookingId: 'Бронь', newBookingId: 'Бронь',
  createdBy: 'Пользователь', approvedBy: 'Пользователь', rejectedBy: 'Пользователь',
  clearedPriorApprovedBy: 'Пользователь', assignedTo: 'Пользователь', previousAssignee: 'Пользователь',
  recipientUserId: 'Пользователь',
}

function ActorCell({ event }: { event: AuditEvent }) {
  if (!event.actorId) return <span className="text-text-muted">Система</span>
  return (
    <div className="flex flex-col">
      <span className="font-medium text-foreground truncate max-w-40">{event.actorName ?? '—'}</span>
      <span className="font-mono text-2xs text-text-muted">
        {event.actorRole ? `${event.actorRole} · ` : ''}{event.actorId.slice(0, 8)}…
      </span>
    </div>
  )
}

function ActionCell({ action, title }: { action: string; title?: string | null }) {
  const { category, severity } = classifyAction(action)
  return (
    <div className="flex items-center gap-2">
      <span className={`h-2 w-2 shrink-0 rounded-full ${SEVERITY_DOT[severity]}`} aria-hidden />
      <div className="flex min-w-0 flex-col">
        <span className="font-medium text-sm line-clamp-1">{title || humanizeAction(action)}</span>
        <span className={`inline-flex w-fit items-center rounded px-1.5 py-px text-2xs font-medium ${CATEGORY_BADGE[category]}`}>
          {CATEGORY_LABEL[category]}
        </span>
      </div>
    </div>
  )
}

function AdminAuditContent() {
  // All server-side filters + pagination live in the URL so they survive
  // navigation, browser back, and reload, and are shareable. Free-text inputs
  // are debounced to avoid a router write per keystroke.
  const { filters, setFilter, setFilters, resetFilters } = useFilterParams({
    codecs: AUDIT_CODECS,
    debounceKeys: AUDIT_DEBOUNCE_KEYS as unknown as (keyof typeof AUDIT_CODECS)[],
  })
  const { page, size, q, action, actorId, entityType, entityId, from, to, refKey, refId } = filters
  const [selectedEvent, setSelectedEvent] = useState<AuditEvent | null>(null)
  const refPivot = refKey && refId

  const params = {
    page, size,
    ...(q ? { q } : {}),
    ...(action ? { action } : {}),
    ...(actorId ? { actorId } : {}),
    ...(entityType ? { entityType } : {}),
    ...(entityId ? { entityId } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
    ...(refPivot ? { refKey, refId } : {}),
  }

  // Exclude size + page from the badge count — they aren't "filters".
  const activeFilterCount = [q, action, actorId, entityType, entityId, from, to].filter(Boolean).length

  const { data: pageData, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'audit', params],
    queryFn: () => adminApi.listAudit(params).then((r) => r.data.data),
  })
  // items use the generated DTO; cast to the extended AuditEvent (actorName/role/userAgent).
  const events = (pageData?.items ?? []) as AuditEvent[]
  const total = pageData?.totalElements

  // Action picker options sourced from the backend (never drifts from reality),
  // grouped by category for a scannable dropdown.
  const { data: actions } = useQuery({
    queryKey: ['admin', 'audit', 'actions'],
    queryFn: () => adminApi.listAuditActions().then((r) => r.data.data ?? []),
    staleTime: 5 * 60_000,
  })
  const groupedActions = useMemo(() => {
    const groups = new Map<AuditCategory, string[]>()
    for (const a of actions ?? []) {
      const { category } = classifyAction(a)
      const arr = groups.get(category) ?? []
      arr.push(a)
      groups.set(category, arr)
    }
    return [...groups.entries()].sort((a, b) => CATEGORY_LABEL[a[0]].localeCompare(CATEGORY_LABEL[b[0]]))
  }, [actions])

  const handleExport = async () => {
    try {
      const res = await adminApi.exportAuditCsv({
        q: q || undefined, action: action || undefined, actorId: actorId || undefined,
        entityType: entityType || undefined, entityId: entityId || undefined,
        from: from || undefined, to: to || undefined,
      })
      const blob = new Blob([res.data as BlobPart], { type: 'text/csv' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `audit-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      // Defer revocation: some browsers haven't started the download when click() returns.
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      toast.success('Экспорт готов')
    } catch (err) {
      handleStaffError(err)
    }
  }

  const applyPreset = (days: number) => {
    // Single batched write — sequential setFilter calls would clobber each other.
    setFilters({ from: isoDay(days), to: isoDay(0) })
  }

  if (isError && !pageData) return <QueryErrorCard onRetry={() => void refetch()} />

  const filterContent = (
    <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center md:gap-3">
      {/*
        Deliberately native. `filterContent` is handed to <FilterDrawer>, which
        renders it TWICE — inline on desktop and inside a ResponsiveSheet
        (Radix Drawer) on mobile. A Radix Select here would mount two portalled
        listboxes for one logical control and would fight the sheet's own drag
        gesture. Native keeps one control, the OS wheel picker on touch, and
        `<optgroup>` — which the Radix listbox cannot express as cheaply.
        Height/font floors: h-11 below md, plus the 16px coarse-pointer rule in
        globals.css.
      */}
      <select value={action} onChange={(e) => setFilter('action', e.target.value)} aria-label="Действие"
        className="h-11 w-full rounded-lg border border-border-rest bg-surface-base px-3 text-sm md:h-8 md:w-auto">
        <option value="">Все действия</option>
        {groupedActions.map(([cat, list]) => (
          <optgroup key={cat} label={CATEGORY_LABEL[cat]}>
            {list.map((a) => <option key={a} value={a}>{humanizeAction(a)}</option>)}
          </optgroup>
        ))}
      </select>
      <select value={entityType} onChange={(e) => setFilter('entityType', e.target.value)} aria-label="Тип сущности"
        className="h-11 w-full rounded-lg border border-border-rest bg-surface-base px-3 text-sm md:h-8 md:w-auto">
        <option value="">Все типы</option>
        {ENTITY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
      </select>
      <input type="text" placeholder="Actor ID" aria-label="Actor ID" value={actorId}
        onChange={(e) => setFilter('actorId', e.target.value)}
        className="w-full md:w-36 rounded-lg border bg-surface-base px-3 py-1.5 text-sm" />
      <input type="text" placeholder="Entity ID" aria-label="Entity ID" value={entityId}
        onChange={(e) => setFilter('entityId', e.target.value)}
        className="w-full md:w-36 rounded-lg border bg-surface-base px-3 py-1.5 text-sm" />
      <input type="date" aria-label="Дата от" value={from} onChange={(e) => setFilter('from', e.target.value)}
        className="w-full md:w-auto rounded-lg border bg-surface-base px-3 py-1.5 text-base" />
      <input type="date" aria-label="Дата до" value={to} onChange={(e) => setFilter('to', e.target.value)}
        className="w-full md:w-auto rounded-lg border bg-surface-base px-3 py-1.5 text-base" />
      <div className="flex items-center gap-1">
        {DATE_PRESETS.map((p) => (
          <button key={p.label} onClick={() => applyPreset(p.days)}
            className="rounded-lg border px-2 py-1.5 text-xs text-text-muted hover:bg-surface-tinted transition-colors">
            {p.label}
          </button>
        ))}
      </div>
      {activeFilterCount > 0 && (
        <button onClick={resetFilters} className="text-sm text-text-muted hover:text-foreground px-2 py-1.5">Сбросить</button>
      )}
    </div>
  )

  // A persistent free-text search box above the toolbar (the headline filter).
  const searchBar = (
    <div className="relative">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
      <input
        type="search"
        value={q}
        onChange={(e) => setFilter('q', e.target.value)}
        placeholder="Поиск по действию, IP, причине, request id, entity id…"
        aria-label="Поиск по журналу"
        className="w-full rounded-xl border bg-surface-base pl-9 pr-3 py-2 text-sm"
      />
    </div>
  )

  const pagination = (events.length > 0) ? (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2 text-sm">
        <span className="text-text-muted">Размер:</span>
        {[25, 50, 100].map((s) => (
          <button key={s} onClick={() => setFilter('size', s)}
            className={`px-2 py-0.5 rounded ${size === s ? 'bg-foreground text-background' : 'text-text-muted hover:text-foreground'}`}>
            {s}
          </button>
        ))}
        {typeof total === 'number' && <span className="text-text-muted">· всего {total.toLocaleString('ru-RU')}</span>}
      </div>
      <div className="flex items-center gap-2 text-sm">
        <button onClick={() => setFilter('page', Math.max(0, page - 1))} disabled={page === 0}
          className="px-3 py-1 rounded-lg border disabled:opacity-30 hover:bg-surface-tinted transition-colors">←</button>
        <span className="text-text-muted">Стр. {page + 1}</span>
        <button onClick={() => setFilter('page', page + 1)}
          disabled={typeof total === 'number' ? (page + 1) * size >= total : events.length < size}
          className="px-3 py-1 rounded-lg border disabled:opacity-30 hover:bg-surface-tinted transition-colors">→</button>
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

      {searchBar}

      {refPivot && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 text-sm">
          <span className="text-text-muted">Связано с объектом</span>
          <span className="font-medium">{REF_KEY_LABELS[refKey] ?? refKey}</span>
          <span className="font-mono text-xs text-text-muted break-all">{refId.slice(0, 8)}…</span>
          <button
            onClick={() => setFilters({ refKey: '', refId: '', page: 0 })}
            className="ml-auto rounded-lg px-2 py-0.5 text-text-muted hover:bg-surface-tinted transition-colors"
            aria-label="Сбросить фильтр по объекту"
          >
            ✕ Сбросить
          </button>
        </div>
      )}

      <DataSurface
        items={events}
        isLoading={isLoading}
        emptyState={<EmptyState size="inline" title="Событий пока нет" />}
        toolbar={<FilterDrawer activeCount={activeFilterCount} onReset={resetFilters}>{filterContent}</FilterDrawer>}
        density="compact"
        ariaLabel="Аудит"
        pagination={pagination}
        renderCard={(e) => (
          <MobileDataCard
            key={e.id}
            title={e.title || humanizeAction(e.action)}
            subtitle={e.entityType ? `${e.entityType} ${e.entityId?.slice(0, 8) ?? ''}…` : undefined}
            status={{ label: classifyAction(e.action).categoryLabel, variant: 'secondary' }}
            metadata={[
              { icon: Shield, label: e.actorName ?? (e.actorId ? e.actorId.slice(0, 8) + '…' : 'Система') },
              { icon: Clock, label: new Date(e.createdAt).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC' },
              ...(e.reason ? [{ label: e.reason.slice(0, 40) }] : []),
            ]}
            onClick={() => setSelectedEvent(e)}
          />
        )}
        renderTable={() => (
          <div className="rounded-2xl border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-surface-tinted">
                <tr>
                  {['Действие', 'Объект', 'Кто', 'IP', 'Причина', 'Время'].map((h) => (
                    <th key={h} className="px-3 py-2 text-left font-medium text-xs text-text-muted">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {events.map((e) => (
                  <tr key={e.id} onClick={() => setSelectedEvent(e)}
                    role="button" tabIndex={0}
                    onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); setSelectedEvent(e) } }}
                    className="cursor-pointer hover:bg-surface-tinted/50 transition-colors">
                    <td className="px-3 py-2 max-w-sm"><ActionCell action={e.action} title={e.title} /></td>
                    <td className="px-3 py-2 text-text-muted text-sm">
                      {e.entityType && <><span className="font-medium text-foreground">{e.entityType}</span>{e.entityId && <span className="ml-1 font-mono text-xs">{e.entityId.slice(0, 8)}…</span>}</>}
                    </td>
                    <td className="px-3 py-2 text-xs"><ActorCell event={e} /></td>
                    <td className="px-3 py-2 text-text-muted text-sm font-mono text-xs">{e.ipAddress ?? '—'}</td>
                    <td className="px-3 py-2 text-text-muted text-sm max-w-48">{e.reason ? <span className="line-clamp-2">{e.reason}</span> : '—'}</td>
                    <td className="px-3 py-2 text-text-muted text-sm whitespace-nowrap">
                      {new Date(e.createdAt).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'UTC' })} UTC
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
        title={selectedEvent ? (selectedEvent.title || humanizeAction(selectedEvent.action)) : 'Событие'}
        context="audit-detail"
      >
        {selectedEvent && <AuditEventDetail event={selectedEvent} onNavigate={() => setSelectedEvent(null)} />}
      </ResponsiveSheet>
    </div>
  )
}

export default function AdminAuditPage() {
  // useFilterParams reads useSearchParams — needs a Suspense boundary.
  return (
    <Suspense fallback={<div className="p-4" />}>
      <AdminAuditContent />
    </Suspense>
  )
}
