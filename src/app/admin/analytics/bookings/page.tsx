'use client'

import dynamic from 'next/dynamic'
// Skeleton replaced with motion-shimmer
import { KPICard } from '@/components/admin/analytics/KPICard'
import { ChartSkeleton } from '@/components/admin/analytics/ChartSkeleton'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { chartColor } from '@/components/admin/analytics/chartPalette'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { AnalyticsCard } from '@/components/shared/AnalyticsCard'
import { useAnalyticsBookings } from '@/hooks/admin/useAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'
import { EmptyState } from '@/components/shared/EmptyState'

const AnalyticsLineChart = dynamic(
  () => import('@/components/admin/analytics/AnalyticsLineChart').then(m => ({ default: m.AnalyticsLineChart })),
  { ssr: false, loading: () => <ChartSkeleton /> }
)
const AnalyticsBarChart = dynamic(
  () => import('@/components/admin/analytics/AnalyticsBarChart').then(m => ({ default: m.AnalyticsBarChart })),
  { ssr: false, loading: () => <ChartSkeleton /> }
)

export default function BookingsAnalyticsPage() {
  const range = useDateRange('30d')
  const { data, isLoading, isError, refetch } = useAnalyticsBookings(range.from, range.to)

  if (isLoading) return <div className="h-96 rounded-2xl motion-shimmer" />
  if (isError && !data) return <QueryErrorCard onRetry={() => void refetch()} />
  if (!data) return <EmptyState size="inline" title="Нет данных" />

  return (
    <div className="space-y-6">
      <DateRangePicker {...range} />

      {/* Rates */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KPICard title="Completion" value={`${(data.completionRate ?? 0).toFixed(1)}%`} />
        <KPICard title="Cancellation" value={`${(data.cancellationRate ?? 0).toFixed(1)}%`} />
        <KPICard title="No-show" value={`${(data.noShowRate ?? 0).toFixed(1)}%`} />
        <KPICard
          title="Avg подтверждение"
          value={data.avgConfirmTimeMinutes != null ? `${data.avgConfirmTimeMinutes.toFixed(0)} мин` : '—'}
        />
      </div>

      {/* Status breakdown */}
      <AnalyticsCard title="Статусы">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {Object.entries(data.statusBreakdown).map(([status, count]) => (
            <KPICard key={status} title={status} value={count} />
          ))}
        </div>
      </AnalyticsCard>

      {/* Timeline */}
      <AnalyticsCard title="Тренд записей">
        <AnalyticsLineChart
          data={data.timeline}
          xKey="date"
          lines={[
            { dataKey: 'created', color: chartColor.blue, name: 'Создано' },
            { dataKey: 'completed', color: chartColor.success, name: 'Завершено' },
            { dataKey: 'cancelled', color: chartColor.error, name: 'Отменено' },
          ]}
        />
      </AnalyticsCard>

      {/* Peak hours */}
      <AnalyticsCard title="Пиковые часы">
        <AnalyticsBarChart
          data={data.peakHours.map((h) => ({ hour: `${h.hour}:00`, count: h.count }))}
          xKey="hour"
          bars={[{ dataKey: 'count', color: chartColor.brand, name: 'Записи' }]}
          height={250}
        />
      </AnalyticsCard>

      {/* Peak days */}
      <AnalyticsCard title="По дням недели">
        <AnalyticsBarChart
          data={data.peakDays.map((d) => ({ day: d.day, count: d.count }))}
          xKey="day"
          bars={[{ dataKey: 'count', color: chartColor.blue, name: 'Записи' }]}
          height={250}
        />
      </AnalyticsCard>

      {/* Lead time */}
      {data.avgLeadTimeMinutes != null && (
        <AnalyticsCard title="Среднее время до записи">
          <p className="text-2xl font-bold">
            {data.avgLeadTimeMinutes >= 60
              ? `${(data.avgLeadTimeMinutes / 60).toFixed(1)} ч`
              : `${data.avgLeadTimeMinutes.toFixed(0)} мин`}
          </p>
          <p className="text-xs text-text-muted">от создания до начала приёма</p>
        </AnalyticsCard>
      )}
    </div>
  )
}
