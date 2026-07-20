'use client'

// Skeleton replaced with motion-shimmer
import { KPICard } from '@/components/admin/analytics/KPICard'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { chartColor } from '@/components/admin/analytics/chartPalette'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { AnalyticsCard } from '@/components/shared/AnalyticsCard'
import { useAnalyticsClients } from '@/hooks/admin/useAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'
import { CohortRetentionCard } from '@/components/admin/CohortRetentionCard'
import dynamic from 'next/dynamic'
import { EmptyState } from '@/components/shared/EmptyState'

const AnalyticsLineChart = dynamic(
  () => import('@/components/admin/analytics/AnalyticsLineChart').then((m) => m.AnalyticsLineChart),
  { ssr: false, loading: () => <div className="h-64 animate-pulse rounded-xl bg-surface-secondary" /> },
)

export default function ClientInsightsPage() {
  const range = useDateRange('30d')
  const { data, isLoading, isError, refetch } = useAnalyticsClients(range.from, range.to)

  if (isLoading) return <div className="h-96 rounded-2xl motion-shimmer" />
  if (isError && !data) return <QueryErrorCard onRetry={() => void refetch()} />
  if (!data) return <EmptyState size="inline" title="Нет данных" />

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

      <AnalyticsCard title="Регистрации клиентов">
        <AnalyticsLineChart
          data={data.registrationTimeline}
          xKey="date"
          lines={[{ dataKey: 'value', color: chartColor.blue, name: 'Новые клиенты' }]}
        />
      </AnalyticsCard>

      {Object.keys(data.clientsBySource).length > 0 && (
        <AnalyticsCard title="Источник регистрации">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 text-sm">
            {Object.entries(data.clientsBySource).map(([source, count]) => (
              <div key={source}>
                <span className="text-text-muted">{source}:</span> {count}
              </div>
            ))}
          </div>
        </AnalyticsCard>
      )}

      <CohortRetentionCard from={range.from} to={range.to} />
    </div>
  )
}
