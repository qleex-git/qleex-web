'use client'

import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { adminApi } from '@/lib/admin-api'
import { AnalyticsCard } from '@/components/shared/AnalyticsCard'

function formatDateTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

const STATUS_LABEL: Record<string, string> = {
  PENDING: 'Ожидание',
  CONFIRMED: 'Подтверждена',
  COMPLETED: 'Завершена',
  CANCELLED: 'Отменена',
  NO_SHOW: 'Неявка',
  CLIENT_ARRIVED: 'Клиент пришёл',
}

/** Master's recent bookings + audit-log feed, shown on the per-master analytics detail page. */
export function MasterActivitySections({ masterId }: { masterId: string }) {
  const bookings = useQuery({
    queryKey: ['admin', 'master-bookings', masterId],
    queryFn: () => adminApi.bookingsByMaster(masterId, 0, 20).then((r) => r.data.data ?? []),
    enabled: !!masterId,
  })

  const audit = useQuery({
    queryKey: ['admin', 'master-audit', masterId],
    queryFn: () =>
      // entityType=MASTER_PROFILE matches the whole master audit domain (lifecycle, moderation, view).
      adminApi.listAudit({ entityType: 'MASTER_PROFILE', entityId: masterId, page: 0, size: 20 }).then((r) => r.data.data?.items ?? []),
    enabled: !!masterId,
  })

  return (
    <>
      <AnalyticsCard title="Брони мастера">
        {bookings.isLoading && <div className="h-24 rounded-xl motion-shimmer" />}
        {bookings.isError && <p className="text-sm text-state-error">Не удалось загрузить брони</p>}
        {!bookings.isLoading && !bookings.isError && (bookings.data?.length ?? 0) === 0 && (
          <p className="text-sm text-text-muted">Записей нет</p>
        )}
        {(bookings.data?.length ?? 0) > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-text-muted">
                  <th className="text-left py-2 pr-3 font-medium">Дата</th>
                  <th className="text-left py-2 pr-3 font-medium">Услуга</th>
                  <th className="text-left py-2 pl-2 font-medium">Статус</th>
                </tr>
              </thead>
              <tbody>
                {(bookings.data ?? []).map((b) => (
                  <tr key={b.id} className="border-b last:border-0">
                    <td className="py-2 pr-3">{formatDateTime(b.startsAt)}</td>
                    <td className="py-2 pr-3">{b.serviceTitle}</td>
                    <td className="py-2 pl-2 text-text-muted">{STATUS_LABEL[b.status] ?? b.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AnalyticsCard>

      <AnalyticsCard title="Лента логов">
        {audit.isLoading && <div className="h-24 rounded-xl motion-shimmer" />}
        {audit.isError && <p className="text-sm text-state-error">Не удалось загрузить журнал</p>}
        {!audit.isLoading && !audit.isError && (audit.data?.length ?? 0) === 0 && (
          <p className="text-sm text-text-muted">Событий нет</p>
        )}
        {(audit.data?.length ?? 0) > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-text-muted">
                  <th className="text-left py-2 pr-3 font-medium">Действие</th>
                  <th className="text-left py-2 pr-3 font-medium">Кто</th>
                  <th className="text-left py-2 pl-2 font-medium">Время</th>
                </tr>
              </thead>
              <tbody>
                {(audit.data ?? []).map((e) => (
                  <tr key={e.id} className="border-b last:border-0">
                    <td className="py-2 pr-3 font-medium">{e.action}</td>
                    <td className="py-2 pr-3 font-mono text-xs text-text-muted">
                      {e.actorId ? e.actorId.slice(0, 8) + '…' : '—'}
                    </td>
                    <td className="py-2 pl-2 text-text-muted">{formatDateTime(e.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-3">
          <Link
            href={`/admin/audit?entityType=MASTER_PROFILE&entityId=${masterId}`}
            className="text-xs text-text-muted hover:underline"
          >
            Все события аудита →
          </Link>
        </div>
      </AnalyticsCard>
    </>
  )
}
