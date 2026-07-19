'use client'

import Link from 'next/link'
import { Globe, Clock, User as UserIcon, Hash, FileText, Monitor, Link2, ArrowLeftRight } from 'lucide-react'
import { CopyIdButton } from '@/components/admin/CopyIdButton'
import type { AuditEvent } from '@/types/admin'
import { classifyAction, humanizeAction, CATEGORY_BADGE, SEVERITY_DOT, SEVERITY_LABEL } from '@/lib/audit-taxonomy'
import { ISO_DATETIME, toMoscowTime, changePairs, parseMetadataObject } from '@/lib/audit-metadata'

function fullTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return (
    d.toLocaleString('ru-RU', {
      day: 'numeric', month: 'long', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'UTC',
    }) + ' UTC'
  )
}

function relativeTime(iso: string): string | null {
  const d = new Date(iso).getTime()
  if (Number.isNaN(d)) return null
  const diff = Date.now() - d
  const min = Math.round(diff / 60000)
  if (min < 1) return 'только что'
  if (min < 60) return `${min} мин назад`
  const hr = Math.round(min / 60)
  if (hr < 24) return `${hr} ч назад`
  const day = Math.round(hr / 24)
  return `${day} дн назад`
}

/** Renders the metadata JSON payload as a readable key/value list (falls back to raw text). */
function MetadataView({ metadata }: { metadata: string }) {
  // Own parse (not the shared parseMetadataObject): the raw-payload view deliberately falls
  // back to showing the raw text / a stringified non-object, whereas the helper returns {}.
  let parsed: unknown
  try {
    parsed = JSON.parse(metadata)
  } catch {
    return <pre className="text-xs whitespace-pre-wrap break-all font-mono text-foreground">{metadata}</pre>
  }
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    const entries = Object.entries(parsed as Record<string, unknown>)
    if (entries.length === 0) return <p className="text-sm text-text-muted">—</p>
    return (
      <dl className="grid grid-cols-[minmax(0,9rem)_1fr] gap-x-3 gap-y-1.5 text-sm">
        {entries.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="font-mono text-xs text-text-muted truncate py-0.5">{k}</dt>
            <dd className="break-all py-0.5">
              {typeof v === 'object' ? (
                <code className="text-xs">{JSON.stringify(v)}</code>
              ) : typeof v === 'string' && ISO_DATETIME.test(v) ? (
                <span>
                  {toMoscowTime(v)} <span className="text-text-muted font-mono text-[11px]">{v}</span>
                </span>
              ) : (
                String(v)
              )}
            </dd>
          </div>
        ))}
      </dl>
    )
  }
  return <pre className="text-xs whitespace-pre-wrap break-all font-mono">{JSON.stringify(parsed, null, 2)}</pre>
}

function Field({ icon: Icon, label, children }: { icon: typeof Globe; label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs text-text-muted mb-1 flex items-center gap-1.5">
        <Icon className="h-3.5 w-3.5" /> {label}
      </p>
      {children}
    </div>
  )
}

/**
 * Full, top-level detail view for a single audit event. Deep-links (entity, actor)
 * point back to the main /audit page pre-filtered, so an admin can pivot from any
 * event to "everything this actor did" or "everything done to this entity".
 */
export function AuditEventDetail({ event, onNavigate }: { event: AuditEvent; onNavigate?: () => void }) {
  const { category, categoryLabel, severity } = classifyAction(event.action)
  const rel = relativeTime(event.createdAt)
  const refs = event.resolvedRefs ?? []
  const highlights = refs.filter((r) => r.key !== 'entity')
  const entityRef = refs.find((r) => r.key === 'entity')
  const changes = changePairs(parseMetadataObject(event.metadata))

  return (
    <div className="space-y-4 px-1">
      {/* Header: category + severity + humanized action + raw code */}
      <div className="flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${CATEGORY_BADGE[category]}`}>
          {categoryLabel}
        </span>
        <span className="inline-flex items-center gap-1.5 text-xs text-text-muted">
          <span className={`h-2 w-2 rounded-full ${SEVERITY_DOT[severity]}`} /> {SEVERITY_LABEL[severity]}
        </span>
      </div>
      <div>
        <p className="text-sm font-medium">{event.title || humanizeAction(event.action)}</p>
        <code className="text-[11px] font-mono text-text-muted">{event.action}</code>
      </div>

      {highlights.length > 0 && (
        <Field icon={Link2} label="Связанные объекты">
          <div className="space-y-2.5">
            {highlights.map((r) => (
              <div key={r.key}>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-text-muted">{r.label}:</span>
                  {r.name ? (
                    <span className="text-sm font-medium">{r.name}</span>
                  ) : (
                    <span className="text-sm text-text-muted">не найдено</span>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <Link
                    href={`/admin/audit?refKey=${encodeURIComponent(r.key)}&refId=${encodeURIComponent(r.id)}`}
                    onClick={onNavigate}
                    className="text-[11px] font-mono text-text-muted hover:underline break-all"
                    title="Показать все события с этим объектом"
                  >
                    {r.id}
                  </Link>
                  <CopyIdButton id={r.id} />
                </div>
              </div>
            ))}
          </div>
        </Field>
      )}

      <Field icon={UserIcon} label="Кто выполнил">
        {event.actorId ? (
          <div className="space-y-0.5">
            {event.actorName && <p className="text-sm font-medium">{event.actorName}</p>}
            <div className="flex items-center gap-2">
              {event.actorRole && (
                <span className="rounded bg-surface-tinted px-1.5 py-0.5 text-[10px] font-medium text-text-muted">{event.actorRole}</span>
              )}
              <Link href={`/admin/audit?actorId=${encodeURIComponent(event.actorId)}`} onClick={onNavigate} className="text-xs font-mono text-text-muted hover:underline break-all">
                {event.actorId}
              </Link>
              <CopyIdButton id={event.actorId} />
            </div>
          </div>
        ) : (
          <p className="text-sm text-text-muted">Система</p>
        )}
      </Field>

      {event.entityType && (
        <Field icon={Hash} label="Объект">
          <p className="text-sm font-medium">{event.entityType}{entityRef?.name ? ` · ${entityRef.name}` : ''}</p>
          {event.entityId && (
            <div className="flex items-center gap-2 mt-1">
              <Link
                href={`/admin/audit?entityType=${encodeURIComponent(event.entityType)}&entityId=${encodeURIComponent(event.entityId)}`}
                onClick={onNavigate}
                className="text-xs font-mono text-text-muted hover:underline break-all"
              >
                {event.entityId}
              </Link>
              <CopyIdButton id={event.entityId} />
            </div>
          )}
        </Field>
      )}

      {event.reason && (
        <Field icon={FileText} label="Причина">
          <p className="text-sm whitespace-pre-wrap">{event.reason}</p>
        </Field>
      )}

      {changes.length > 0 && (
        <Field icon={ArrowLeftRight} label="Изменения">
          <div className="space-y-1.5">
            {changes.map((c) => (
              <div key={c.key} className="text-sm flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="text-xs text-text-muted">{c.label}:</span>
                <span className="text-text-muted line-through">{c.before}</span>
                <ArrowLeftRight className="h-3 w-3 text-text-muted shrink-0" />
                <span className="font-medium">{c.after}</span>
              </div>
            ))}
          </div>
        </Field>
      )}

      {event.metadata && (
        <Field icon={FileText} label="Данные события">
          <div className="rounded-lg border bg-surface-tinted/50 p-2.5 overflow-x-auto">
            <MetadataView metadata={event.metadata} />
          </div>
        </Field>
      )}

      {(event.ipAddress || event.userAgent) && (
        <Field icon={Globe} label="Источник">
          {event.ipAddress && <p className="text-sm font-mono">{event.ipAddress}</p>}
          {event.userAgent && (
            <p className="text-xs text-text-muted mt-1 flex items-start gap-1.5 break-all">
              <Monitor className="h-3.5 w-3.5 shrink-0 mt-0.5" /> {event.userAgent}
            </p>
          )}
        </Field>
      )}

      <Field icon={Clock} label="Время">
        <p className="text-sm">{fullTime(event.createdAt)}</p>
        {rel && <p className="text-xs text-text-muted">{rel}</p>}
        {event.requestId && (
          <div className="flex items-center gap-2 mt-1.5">
            <span className="text-[10px] text-text-muted">request</span>
            <code className="text-[10px] font-mono text-text-muted break-all">{event.requestId}</code>
            <CopyIdButton id={event.requestId} />
          </div>
        )}
      </Field>
    </div>
  )
}
