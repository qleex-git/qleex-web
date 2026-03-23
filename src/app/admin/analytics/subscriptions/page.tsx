'use client'

import { Skeleton } from '@/components/ui/skeleton'
import { MoneyKPICard } from '@/components/admin/analytics/MoneyKPICard'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { useSubscriptionAnalytics } from '@/hooks/admin/useAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'
import { formatKopecks } from '@/lib/format'
import dynamic from 'next/dynamic'

const AnalyticsPieChart = dynamic(
  () => import('@/components/admin/analytics/AnalyticsPieChart').then((m) => m.AnalyticsPieChart),
  { ssr: false },
)

export default function SubscriptionsPage() {
  const range = useDateRange('30d')
  const { data, isLoading, isError, refetch } = useSubscriptionAnalytics(range.from, range.to)

  if (isLoading) return <Skeleton className="h-96 rounded-2xl" />
  if (isError && !data) return <QueryErrorCard onRetry={() => void refetch()} />
  if (!data) return <p className="text-muted-foreground">Нет данных</p>

  const planDistEntries = Object.entries(data.planDistribution)
  const avgEntries = Object.entries(data.avgRevenuePerPlanKopecks)

  return (
    <div className="space-y-6">
      <DateRangePicker {...range} />

      <MoneyKPICard title="Комиссионный доход" kopecks={data.commissionRevenueKopecks} />

      {planDistEntries.length > 0 && (
        <div className="rounded-2xl border bg-card p-5">
          <h2 className="text-sm font-semibold mb-4">Распределение по планам</h2>
          <AnalyticsPieChart
            data={planDistEntries.map(([name, value]) => ({ name, value }))}
          />
        </div>
      )}

      {avgEntries.length > 0 && (
        <div className="rounded-2xl border bg-card p-5">
          <h2 className="text-sm font-semibold mb-3">Средняя выручка по плану</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="text-left py-2 pr-3 font-medium">План</th>
                  <th className="text-right py-2 pl-2 font-medium">Средняя выручка</th>
                </tr>
              </thead>
              <tbody>
                {avgEntries.map(([plan, kopecks]) => (
                  <tr key={plan} className="border-b last:border-0">
                    <td className="py-2.5 pr-3 font-medium">{plan}</td>
                    <td className="py-2.5 pl-2 text-right">{formatKopecks(kopecks)}</td>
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
