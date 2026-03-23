'use client'

import { Skeleton } from '@/components/ui/skeleton'
import { MoneyKPICard } from '@/components/admin/analytics/MoneyKPICard'
import { KPICard } from '@/components/admin/analytics/KPICard'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { useAnalyticsRevenue } from '@/hooks/admin/useAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'
import { formatKopecks } from '@/lib/format'
import dynamic from 'next/dynamic'
import Link from 'next/link'

const AnalyticsLineChart = dynamic(
  () => import('@/components/admin/analytics/AnalyticsLineChart').then((m) => m.AnalyticsLineChart),
  { ssr: false },
)
const AnalyticsPieChart = dynamic(
  () => import('@/components/admin/analytics/AnalyticsPieChart').then((m) => m.AnalyticsPieChart),
  { ssr: false },
)

export default function RevenuePage() {
  const range = useDateRange('30d')
  const { data, isLoading, isError, refetch } = useAnalyticsRevenue(range.from, range.to)

  if (isLoading) return <Skeleton className="h-96 rounded-2xl" />
  if (isError && !data) return <QueryErrorCard onRetry={() => void refetch()} />
  if (!data) return <p className="text-muted-foreground">Нет данных</p>

  return (
    <div className="space-y-6">
      <DateRangePicker {...range} />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <MoneyKPICard title="GMV" kopecks={data.gmvKopecks} delta={data.deltaGmv} />
        <MoneyKPICard title="Net Captured" kopecks={data.gmvKopecks - data.refundsKopecks} />
        <MoneyKPICard title="Platform Fees" kopecks={data.platformFeesKopecks} />
        <MoneyKPICard title="Refunds" kopecks={data.refundsKopecks} />
        <MoneyKPICard title="Avg Check" kopecks={data.avgTransactionKopecks} />
      </div>

      <div className="rounded-2xl border bg-card p-5">
        <h2 className="text-sm font-semibold mb-4">Выручка по дням</h2>
        <AnalyticsLineChart
          data={data.revenueTimeline}
          xKey="date"
          lines={[{ dataKey: 'gmvKopecks', color: '#10b981', name: 'GMV' }]}
        />
      </div>

      {data.paymentMethodBreakdown.length > 0 && (
        <div className="rounded-2xl border bg-card p-5">
          <h2 className="text-sm font-semibold mb-4">Способы оплаты</h2>
          <AnalyticsPieChart
            data={data.paymentMethodBreakdown.map((p) => ({ name: p.method, value: p.count }))}
          />
        </div>
      )}

      {data.topMastersByRevenue.length > 0 && (
        <div className="rounded-2xl border bg-card p-5">
          <h2 className="text-sm font-semibold mb-4">Топ мастеров по выручке</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="text-left py-2 pr-3 font-medium">#</th>
                  <th className="text-left py-2 pr-3 font-medium">Мастер</th>
                  <th className="text-left py-2 pr-3 font-medium">Город</th>
                  <th className="text-right py-2 px-2 font-medium">GMV</th>
                  <th className="text-right py-2 px-2 font-medium">Fees</th>
                  <th className="text-right py-2 pl-2 font-medium">Транзакций</th>
                </tr>
              </thead>
              <tbody>
                {data.topMastersByRevenue.map((m, i) => (
                  <tr key={m.masterId} className="border-b last:border-0">
                    <td className="py-2.5 pr-3 text-muted-foreground">{i + 1}</td>
                    <td className="py-2.5 pr-3 font-medium">
                      <Link href={`/admin/analytics/masters/${m.masterId}`} className="hover:underline">
                        {m.displayName}
                      </Link>
                    </td>
                    <td className="py-2.5 pr-3 text-muted-foreground">{m.city}</td>
                    <td className="py-2.5 px-2 text-right">{formatKopecks(m.gmvKopecks)}</td>
                    <td className="py-2.5 px-2 text-right">{formatKopecks(m.feesKopecks)}</td>
                    <td className="py-2.5 pl-2 text-right">{m.transactionsCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <KPICard title="Транзакций" value={data.transactionCount} />
    </div>
  )
}
