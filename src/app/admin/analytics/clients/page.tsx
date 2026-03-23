'use client'

import { Skeleton } from '@/components/ui/skeleton'
import { KPICard } from '@/components/admin/analytics/KPICard'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { useAnalyticsClients } from '@/hooks/admin/useAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'
import dynamic from 'next/dynamic'

const AnalyticsLineChart = dynamic(
  () => import('@/components/admin/analytics/AnalyticsLineChart').then((m) => m.AnalyticsLineChart),
  { ssr: false },
)

export default function ClientInsightsPage() {
  const range = useDateRange('30d')
  const { data, isLoading, isError, refetch } = useAnalyticsClients(range.from, range.to)

  if (isLoading) return <Skeleton className="h-96 rounded-2xl" />
  if (isError && !data) return <QueryErrorCard onRetry={() => void refetch()} />
  if (!data) return <p className="text-muted-foreground">Нет данных</p>

  return (
    <div className="space-y-6">
      <DateRangePicker {...range} />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <KPICard title="Всего клиентов" value={data.totalClients} />
        <KPICard title="Активных за период" value={data.bookingClients} />
        <KPICard title="Новых" value={data.newClients} delta={data.deltaNewClients} />
        <KPICard title="Повторных %" value={`${data.repeatClientRate.toFixed(0)}%`} />
        <KPICard
          title="Churned"
          value={data.churnedClients ?? '—'}
          delta={data.churnRate != null ? -data.churnRate : null}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <KPICard title="Avg записей/клиент" value={data.avgBookingsPerClient.toFixed(1)} />
        <KPICard
          title="Churn rate"
          value={data.churnRate != null ? `${data.churnRate.toFixed(1)}%` : '—'}
        />
      </div>

      <div className="rounded-2xl border bg-card p-5">
        <h2 className="text-sm font-semibold mb-4">Регистрации клиентов</h2>
        <AnalyticsLineChart
          data={data.registrationTimeline}
          xKey="date"
          lines={[{ dataKey: 'value', color: '#3b82f6', name: 'Новые клиенты' }]}
        />
      </div>

      {Object.keys(data.clientsBySource).length > 0 && (
        <div className="rounded-2xl border bg-card p-5">
          <h2 className="text-sm font-semibold mb-3">Источник регистрации</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 text-sm">
            {Object.entries(data.clientsBySource).map(([source, count]) => (
              <div key={source}>
                <span className="text-muted-foreground">{source}:</span> {count}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
