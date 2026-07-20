'use client'

// Skeleton replaced with motion-shimmer
import { KPICard } from '@/components/admin/analytics/KPICard'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { chartColor } from '@/components/admin/analytics/chartPalette'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { AnalyticsCard } from '@/components/shared/AnalyticsCard'
import { useAnalyticsNotifications } from '@/hooks/admin/useAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'
import dynamic from 'next/dynamic'
import { EmptyState } from '@/components/shared/EmptyState'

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

  if (isLoading) return <div className="h-96 rounded-2xl motion-shimmer" />
  if (isError && !data) return <QueryErrorCard onRetry={() => void refetch()} />
  if (!data) return <EmptyState size="inline" title="Нет данных" />

  return (
    <div className="space-y-6">
      <DateRangePicker {...range} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KPICard title="Отправлено" value={data.totalSent} />
        <KPICard title="Ошибок" value={data.totalFailed} />
        <KPICard title="Delivery Rate" value={`${data.deliveryRate.toFixed(1)}%`} />
        <KPICard title="В ожидании" value={data.totalPending} />
      </div>

      <AnalyticsCard title="Timeline">
        <AnalyticsLineChart
          data={data.timeline}
          xKey="date"
          lines={[
            { dataKey: 'sent', color: chartColor.success, name: 'Sent' },
            { dataKey: 'failed', color: chartColor.error, name: 'Failed' },
          ]}
        />
      </AnalyticsCard>

      {Object.keys(data.failureBreakdown).length > 0 && (
        <AnalyticsCard title="Причины ошибок">
          <AnalyticsPieChart
            data={Object.entries(data.failureBreakdown).map(([name, value]) => ({ name, value }))}
          />
        </AnalyticsCard>
      )}

      {data.byEventType.length > 0 && (
        <AnalyticsCard title="По типу события">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-text-muted">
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
                    <td className="py-2 px-2 text-right text-state-success">{e.sent}</td>
                    <td className="py-2 pl-2 text-right text-state-error">{e.failed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AnalyticsCard>
      )}

      <p className="text-xs text-text-muted">
        Данные SMS/Email из notification_deliveries. Telegram и Push отслеживаются отдельно.
      </p>
    </div>
  )
}
