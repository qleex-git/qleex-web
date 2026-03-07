'use client'

import dynamic from 'next/dynamic'
import { Skeleton } from '@/components/ui/skeleton'
import { KPICard } from '@/components/admin/analytics/KPICard'
import { ChartSkeleton } from '@/components/admin/analytics/ChartSkeleton'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { useAnalyticsBookings } from '@/hooks/admin/useAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'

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

  if (isLoading) return <Skeleton className="h-96 rounded-2xl" />
  if (isError && !data) return <QueryErrorCard onRetry={() => void refetch()} />
  if (!data) return <p className="text-muted-foreground">Нет данных</p>

  return (
    <div className="space-y-6">
      <DateRangePicker {...range} />

      {/* Rates */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KPICard title="Completion" value={`${data.completionRate.toFixed(1)}%`} />
        <KPICard title="Cancellation" value={`${data.cancellationRate.toFixed(1)}%`} />
        <KPICard title="No-show" value={`${data.noShowRate.toFixed(1)}%`} />
        <KPICard
          title="Avg подтверждение"
          value={data.avgConfirmTimeMinutes != null ? `${data.avgConfirmTimeMinutes.toFixed(0)} мин` : '—'}
        />
      </div>

      {/* Status breakdown */}
      <div className="rounded-2xl border bg-card p-5">
        <h2 className="text-sm font-semibold mb-4">Статусы</h2>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {Object.entries(data.statusBreakdown).map(([status, count]) => (
            <KPICard key={status} title={status} value={count} />
          ))}
        </div>
      </div>

      {/* Timeline */}
      <div className="rounded-2xl border bg-card p-5">
        <h2 className="text-sm font-semibold mb-4">Тренд записей</h2>
        <AnalyticsLineChart
          data={data.timeline}
          xKey="date"
          lines={[
            { dataKey: 'created', color: '#3b82f6', name: 'Создано' },
            { dataKey: 'completed', color: '#10b981', name: 'Завершено' },
            { dataKey: 'cancelled', color: '#ef4444', name: 'Отменено' },
          ]}
        />
      </div>

      {/* Peak hours */}
      <div className="rounded-2xl border bg-card p-5">
        <h2 className="text-sm font-semibold mb-4">Пиковые часы</h2>
        <AnalyticsBarChart
          data={data.peakHours.map((h) => ({ hour: `${h.hour}:00`, count: h.count }))}
          xKey="hour"
          bars={[{ dataKey: 'count', color: '#8b5cf6', name: 'Записи' }]}
          height={250}
        />
      </div>

      {/* Peak days */}
      <div className="rounded-2xl border bg-card p-5">
        <h2 className="text-sm font-semibold mb-4">По дням недели</h2>
        <AnalyticsBarChart
          data={data.peakDays.map((d) => ({ day: d.day, count: d.count }))}
          xKey="day"
          bars={[{ dataKey: 'count', color: '#3b82f6', name: 'Записи' }]}
          height={250}
        />
      </div>

      {/* Lead time */}
      {data.avgLeadTimeMinutes != null && (
        <div className="rounded-2xl border bg-card p-5">
          <h2 className="text-sm font-semibold mb-2">Среднее время до записи</h2>
          <p className="text-2xl font-bold">
            {data.avgLeadTimeMinutes >= 60
              ? `${(data.avgLeadTimeMinutes / 60).toFixed(1)} ч`
              : `${data.avgLeadTimeMinutes.toFixed(0)} мин`}
          </p>
          <p className="text-xs text-muted-foreground">от создания до начала приёма</p>
        </div>
      )}
    </div>
  )
}
