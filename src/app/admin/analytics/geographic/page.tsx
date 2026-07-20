'use client'

// Skeleton replaced with motion-shimmer
import { KPICard } from '@/components/admin/analytics/KPICard'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { chartColor } from '@/components/admin/analytics/chartPalette'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { AnalyticsCard } from '@/components/shared/AnalyticsCard'
import { useGeographicAnalytics } from '@/hooks/admin/useAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'
import { formatKopecks } from '@/lib/format'
import dynamic from 'next/dynamic'
import { EmptyState } from '@/components/shared/EmptyState'

const AnalyticsBarChart = dynamic(
  () => import('@/components/admin/analytics/AnalyticsBarChart').then((m) => m.AnalyticsBarChart),
  { ssr: false },
)

export default function GeographicPage() {
  const range = useDateRange('30d')
  const { data, isLoading, isError, refetch } = useGeographicAnalytics(range.from, range.to)

  if (isLoading) return <div className="h-96 rounded-2xl motion-shimmer" />
  if (isError && !data) return <QueryErrorCard onRetry={() => void refetch()} />
  if (!data) return <EmptyState size="inline" title="Нет данных" />

  const totalBookings = data.cities.reduce((s, c) => s + c.bookings, 0)
  const totalMasters = data.cities.reduce((s, c) => s + c.masters, 0)

  return (
    <div className="space-y-6">
      <DateRangePicker {...range} />

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <KPICard title="Городов" value={data.cities.length} />
        <KPICard title="Записей" value={totalBookings} />
        <KPICard title="Мастеров" value={totalMasters} />
      </div>

      {data.cities.length > 0 && (
        <AnalyticsCard title="Записи по городам">
          <AnalyticsBarChart
            data={data.cities}
            xKey="city"
            bars={[{ dataKey: 'bookings', color: chartColor.indigo, name: 'Записи' }]}
          />
        </AnalyticsCard>
      )}

      {data.cities.length > 0 && (
        <AnalyticsCard title="Города">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-text-muted">
                  <th className="text-left py-2 pr-3 font-medium">Город</th>
                  <th className="text-right py-2 px-2 font-medium">Записи</th>
                  <th className="text-right py-2 px-2 font-medium">Выручка</th>
                  <th className="text-right py-2 px-2 font-medium">Мастеров</th>
                  <th className="text-right py-2 pl-2 font-medium">Рост</th>
                </tr>
              </thead>
              <tbody>
                {data.cities.map((c) => (
                  <tr key={c.city} className="border-b last:border-0">
                    <td className="py-2.5 pr-3 font-medium">{c.city}</td>
                    <td className="py-2.5 px-2 text-right">{c.bookings}</td>
                    <td className="py-2.5 px-2 text-right">{formatKopecks(c.revenueKopecks)}</td>
                    <td className="py-2.5 px-2 text-right">{c.masters}</td>
                    <td className="py-2.5 pl-2 text-right">
                      {c.growthPercent != null ? (
                        <span className={c.growthPercent > 0 ? 'text-state-success' : c.growthPercent < 0 ? 'text-state-error' : ''}>
                          {c.growthPercent > 0 ? '+' : ''}{c.growthPercent.toFixed(1)}%
                        </span>
                      ) : (
                        <span className="text-text-muted">&mdash;</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AnalyticsCard>
      )}
    </div>
  )
}
