'use client'

import dynamic from 'next/dynamic'
import { Skeleton } from '@/components/ui/skeleton'
import { KPICard } from '@/components/admin/analytics/KPICard'
import { ChartSkeleton } from '@/components/admin/analytics/ChartSkeleton'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { useAnalyticsUsers } from '@/hooks/admin/useAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'

const AnalyticsLineChart = dynamic(
  () => import('@/components/admin/analytics/AnalyticsLineChart').then(m => ({ default: m.AnalyticsLineChart })),
  { ssr: false, loading: () => <ChartSkeleton /> }
)
const AnalyticsBarChart = dynamic(
  () => import('@/components/admin/analytics/AnalyticsBarChart').then(m => ({ default: m.AnalyticsBarChart })),
  { ssr: false, loading: () => <ChartSkeleton /> }
)

export default function UsersAnalyticsPage() {
  const range = useDateRange('30d')
  const { data, isLoading, isError, refetch } = useAnalyticsUsers(range.from, range.to)

  if (isLoading) return <Skeleton className="h-96 rounded-2xl" />
  if (isError && !data) return <QueryErrorCard onRetry={() => void refetch()} />
  if (!data) return <p className="text-muted-foreground">Нет данных</p>

  const providerData = Object.entries(data.usersByProvider).map(([name, count]) => ({
    name,
    count,
  }))

  return (
    <div className="space-y-6">
      <DateRangePicker {...range} />

      {/* DAU/WAU/MAU */}
      <div className="grid grid-cols-3 gap-3">
        <KPICard title="DAU" value={data.dau} />
        <KPICard title="WAU" value={data.wau} />
        <KPICard title="MAU" value={data.mau} />
      </div>

      {/* New users timeline */}
      <div className="rounded-2xl border bg-card p-5">
        <h2 className="text-sm font-semibold mb-4">Новые пользователи</h2>
        <AnalyticsLineChart
          data={data.newUsersTimeline}
          xKey="date"
          lines={[{ dataKey: 'value', color: '#8b5cf6', name: 'Новые' }]}
        />
      </div>

      {/* Active users timeline */}
      <div className="rounded-2xl border bg-card p-5">
        <h2 className="text-sm font-semibold mb-4">Активные пользователи</h2>
        <AnalyticsLineChart
          data={data.activeUsersTimeline}
          xKey="date"
          lines={[{ dataKey: 'value', color: '#3b82f6', name: 'Активные' }]}
        />
      </div>

      {/* By provider */}
      <div className="rounded-2xl border bg-card p-5">
        <h2 className="text-sm font-semibold mb-4">По провайдерам</h2>
        <AnalyticsBarChart
          data={providerData}
          xKey="name"
          bars={[{ dataKey: 'count', color: '#8b5cf6', name: 'Пользователи' }]}
          height={250}
        />
      </div>

      {/* By role */}
      <div className="rounded-2xl border bg-card p-5">
        <h2 className="text-sm font-semibold mb-4">По ролям</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {Object.entries(data.usersByRole).map(([role, count]) => (
            <KPICard key={role} title={role} value={count} />
          ))}
        </div>
      </div>

      {/* Retention cohorts */}
      {data.retentionCohorts.length > 0 && (
        <div className="rounded-2xl border bg-card p-5">
          <h2 className="text-sm font-semibold mb-4">Retention когорты</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2 pr-3 font-medium">Когорта</th>
                  <th className="text-right py-2 px-2 font-medium">Размер</th>
                  {data.retentionCohorts[0]?.retentionByWeek.map((_, i) => (
                    <th key={i} className="text-right py-2 px-2 font-medium">W{i}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.retentionCohorts.map((cohort) => (
                  <tr key={cohort.cohortWeek} className="border-b last:border-0">
                    <td className="py-2 pr-3 font-medium">{cohort.cohortWeek}</td>
                    <td className="text-right py-2 px-2">{cohort.cohortSize}</td>
                    {cohort.retentionByWeek.map((pct, i) => (
                      <td
                        key={i}
                        className="text-right py-2 px-2"
                        style={{
                          backgroundColor: `rgba(139, 92, 246, ${Math.min(pct / 100, 1) * 0.3})`,
                        }}
                      >
                        {pct.toFixed(0)}%
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
