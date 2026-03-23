'use client'

import { Skeleton } from '@/components/ui/skeleton'
import { KPICard } from '@/components/admin/analytics/KPICard'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { useAnalyticsNotifications } from '@/hooks/admin/useAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'
import dynamic from 'next/dynamic'

const AnalyticsLineChart = dynamic(
  () => import('@/components/admin/analytics/AnalyticsLineChart').then((m) => m.AnalyticsLineChart),
  { ssr: false },
)
const AnalyticsPieChart = dynamic(
  () => import('@/components/admin/analytics/AnalyticsPieChart').then((m) => m.AnalyticsPieChart),
  { ssr: false },
)

export default function NotificationAnalyticsPage() {
  const range = useDateRange('30d')
  const { data, isLoading, isError, refetch } = useAnalyticsNotifications(range.from, range.to)

  if (isLoading) return <Skeleton className="h-96 rounded-2xl" />
  if (isError && !data) return <QueryErrorCard onRetry={() => void refetch()} />
  if (!data) return <p className="text-muted-foreground">Нет данных</p>

  return (
    <div className="space-y-6">
      <DateRangePicker {...range} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KPICard title="Отправлено" value={data.totalSent} />
        <KPICard title="Ошибок" value={data.totalFailed} />
        <KPICard title="Delivery Rate" value={`${data.deliveryRate.toFixed(1)}%`} />
        <KPICard title="В ожидании" value={data.totalPending} />
      </div>

      <div className="rounded-2xl border bg-card p-5">
        <h2 className="text-sm font-semibold mb-4">Timeline</h2>
        <AnalyticsLineChart
          data={data.timeline}
          xKey="date"
          lines={[
            { dataKey: 'sent', color: '#10b981', name: 'Sent' },
            { dataKey: 'failed', color: '#ef4444', name: 'Failed' },
          ]}
        />
      </div>

      {Object.keys(data.failureBreakdown).length > 0 && (
        <div className="rounded-2xl border bg-card p-5">
          <h2 className="text-sm font-semibold mb-4">Причины ошибок</h2>
          <AnalyticsPieChart
            data={Object.entries(data.failureBreakdown).map(([name, value]) => ({ name, value }))}
          />
        </div>
      )}

      {data.byEventType.length > 0 && (
        <div className="rounded-2xl border bg-card p-5">
          <h2 className="text-sm font-semibold mb-3">По типу события</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="text-left py-2 pr-3 font-medium">Тип</th>
                  <th className="text-right py-2 px-2 font-medium">Всего</th>
                  <th className="text-right py-2 px-2 font-medium">Sent</th>
                  <th className="text-right py-2 pl-2 font-medium">Failed</th>
                </tr>
              </thead>
              <tbody>
                {data.byEventType.map((e) => (
                  <tr key={e.eventType} className="border-b last:border-0">
                    <td className="py-2 pr-3 font-medium">{e.eventType}</td>
                    <td className="py-2 px-2 text-right">{e.total}</td>
                    <td className="py-2 px-2 text-right text-emerald-600">{e.sent}</td>
                    <td className="py-2 pl-2 text-right text-red-500">{e.failed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Данные SMS/Email из notification_deliveries. Telegram и Push отслеживаются отдельно.
      </p>
    </div>
  )
}
