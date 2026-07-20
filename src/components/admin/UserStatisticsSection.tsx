'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { KPICard } from '@/components/admin/analytics/KPICard'
import { MoneyKPICard } from '@/components/admin/analytics/MoneyKPICard'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { AnalyticsCard } from '@/components/shared/AnalyticsCard'
import { chartColor } from '@/components/admin/analytics/chartPalette'
import { useAdminClientDetail } from '@/hooks/admin/useAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'
import { formatKopecks } from '@/lib/format'

const AnalyticsLineChart = dynamic(
  () => import('@/components/admin/analytics/AnalyticsLineChart').then((m) => m.AnalyticsLineChart),
  { ssr: false },
)

function formatDate(iso: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('ru-RU')
}

/** Per-client analytics block shown on the admin user-detail page. Audited server-side. */
export function UserStatisticsSection({ userId }: { userId: string }) {
  const range = useDateRange('30d')
  const { data, isLoading, isError } = useAdminClientDetail(userId, range.from, range.to)

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">Статистика</h2>
      <DateRangePicker {...range} />

      {isLoading && <div className="h-64 rounded-2xl motion-shimmer" />}
      {isError && !data && <p className="text-sm text-text-muted">Не удалось загрузить статистику</p>}

      {data && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <KPICard title="Записей" value={data.totalBookings} delta={data.deltaBookings} />
            <KPICard title="Завершено" value={data.completedBookings} />
            <MoneyKPICard title="Потрачено" kopecks={data.spentInPeriodKopecks} />
            <KPICard title="Неявок" value={data.noShowBookings} />
          </div>

          <AnalyticsCard title="За всё время">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-sm">
              <div><span className="text-text-muted">С нами с:</span> {formatDate(data.memberSince)}</div>
              <div><span className="text-text-muted">Всего записей:</span> {data.lifetimeBookings}</div>
              <div><span className="text-text-muted">Потрачено всего:</span> {formatKopecks(data.lifetimeSpentKopecks)}</div>
              <div><span className="text-text-muted">Мастеров:</span> {data.uniqueMasters}</div>
              <div><span className="text-text-muted">Последняя запись:</span> {formatDate(data.lastBookingAt)}</div>
              <div><span className="text-text-muted">Последний вход:</span> {formatDate(data.lastLoginAt)}</div>
            </div>
          </AnalyticsCard>

          <AnalyticsCard title="Записи по дням">
            <AnalyticsLineChart
              data={data.bookingTimeline}
              xKey="date"
              lines={[{ dataKey: 'value', color: chartColor.brand, name: 'Записи' }]}
            />
          </AnalyticsCard>

          <AnalyticsCard title="Разбивка">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 text-sm">
              <div><span className="text-text-muted">Завершено:</span> {data.completedBookings}</div>
              <div><span className="text-text-muted">Отмена клиент:</span> {data.cancelledByClient}</div>
              <div><span className="text-text-muted">Отмена мастер:</span> {data.cancelledByMaster}</div>
              <div><span className="text-text-muted">Отмена система:</span> {data.cancelledBySystem}</div>
              <div><span className="text-text-muted">Неявка:</span> {data.noShowBookings}</div>
            </div>
          </AnalyticsCard>

          {data.topMasters.length > 0 && (
            <AnalyticsCard title="Любимые мастера">
              <ul className="space-y-1.5 text-sm">
                {data.topMasters.map((m) => (
                  <li key={m.masterId} className="flex items-center justify-between">
                    <Link href={`/admin/analytics/masters/${m.masterId}`} className="font-medium hover:underline">
                      {m.displayName}
                    </Link>
                    <span className="text-text-muted">{m.completedBookings} зап.</span>
                  </li>
                ))}
              </ul>
            </AnalyticsCard>
          )}
        </>
      )}
    </div>
  )
}
