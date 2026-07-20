'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { adminApi } from '@/lib/admin-api'
import { AnalyticsCard } from '@/components/shared/AnalyticsCard'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { AuditEventDetail } from '@/components/admin/AuditEventDetail'
import { classifyAction, humanizeAction, CATEGORY_BADGE, SEVERITY_DOT } from '@/lib/audit-taxonomy'
import type { AuditEvent } from '@/types/admin'

type Tab = 'by' | 'on'

function formatDateTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC'
}

function ActionCell({ action }: { action: string }) {
  const { category, categoryLabel, severity } = classifyAction(action)
  return (
    <div className="flex items-center gap-2">
      <span className={`h-2 w-2 shrink-0 rounded-full ${SEVERITY_DOT[severity]}`} aria-hidden />
      <span className="font-medium">{humanizeAction(action)}</span>
      <span className={`hidden sm:inline-flex items-center rounded px-1.5 py-px text-2xs font-medium ${CATEGORY_BADGE[category]}`}>
        {categoryLabel}
      </span>
    </div>
  )
}

/**
 * In-profile activity log. Two views:
 *  - «Действия» — what this user did (actorId = userId)
 *  - «Над пользователем» — what admins/system did to this user (entityType=USER, entityId=userId)
 * Rows are clickable → full event detail. A deep-link opens the same query on /admin/audit.
 */
export function UserActivitySection({ userId }: { userId: string }) {
  const [tab, setTab] = useState<Tab>('by')
  const [selected, setSelected] = useState<AuditEvent | null>(null)

  const params = tab === 'by'
    ? { actorId: userId, page: 0, size: 25 }
    : { entityType: 'USER', entityId: userId, page: 0, size: 25 }

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'user-activity', userId, tab],
    queryFn: () => adminApi.listAudit(params).then((r) => (r.data.data?.items ?? []) as AuditEvent[]),
    enabled: !!userId,
  })

  const deepLink = tab === 'by'
    ? `/admin/audit?actorId=${encodeURIComponent(userId)}`
    : `/admin/audit?entityType=USER&entityId=${encodeURIComponent(userId)}`

  const events = data ?? []

  return (
    <AnalyticsCard title="Журнал активности">
      <div className="mb-3 inline-flex rounded-lg border p-0.5 text-sm">
        <button
          onClick={() => setTab('by')}
          className={`rounded-md px-3 py-1 transition-colors ${tab === 'by' ? 'bg-foreground text-background' : 'text-text-muted hover:text-foreground'}`}
        >
          Действия
        </button>
        <button
          onClick={() => setTab('on')}
          className={`rounded-md px-3 py-1 transition-colors ${tab === 'on' ? 'bg-foreground text-background' : 'text-text-muted hover:text-foreground'}`}
        >
          Над пользователем
        </button>
      </div>

      {isLoading && <div className="h-24 rounded-xl motion-shimmer" />}
      {isError && <p className="text-sm text-state-error">Не удалось загрузить журнал</p>}
      {!isLoading && !isError && events.length === 0 && (
        <p className="text-sm text-text-muted">Событий нет</p>
      )}

      {events.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-text-muted">
                <th className="text-left py-2 pr-3 font-medium">Действие</th>
                <th className="text-left py-2 pr-3 font-medium">{tab === 'by' ? 'Объект' : 'Кто'}</th>
                <th className="text-left py-2 pl-2 font-medium">Время</th>
              </tr>
            </thead>
            <tbody>
              {events.map((e) => (
                <tr
                  key={e.id}
                  onClick={() => setSelected(e)}
                  role="button" tabIndex={0}
                  onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); setSelected(e) } }}
                  className="border-b last:border-0 cursor-pointer hover:bg-surface-tinted/50 transition-colors"
                >
                  <td className="py-2 pr-3"><ActionCell action={e.action} /></td>
                  <td className="py-2 pr-3 text-text-muted">
                    {tab === 'by'
                      ? (e.entityType ? `${e.entityType}${e.entityId ? ' ' + e.entityId.slice(0, 8) + '…' : ''}` : '—')
                      : (e.actorName ?? (e.actorId ? e.actorId.slice(0, 8) + '…' : 'Система'))}
                  </td>
                  <td className="py-2 pl-2 text-text-muted whitespace-nowrap">{formatDateTime(e.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-3">
        <Link href={deepLink} className="text-xs text-text-muted hover:underline">
          Все события аудита →
        </Link>
      </div>

      <ResponsiveSheet
        open={!!selected}
        onOpenChange={(open) => { if (!open) setSelected(null) }}
        title={selected ? humanizeAction(selected.action) : 'Событие'}
        context="user-activity-detail"
      >
        {selected && <AuditEventDetail event={selected} onNavigate={() => setSelected(null)} />}
      </ResponsiveSheet>
    </AnalyticsCard>
  )
}
