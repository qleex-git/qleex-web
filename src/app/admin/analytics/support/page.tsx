'use client'

import { KPICard } from '@/components/admin/analytics/KPICard'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { chartColor } from '@/components/admin/analytics/chartPalette'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { AnalyticsCard } from '@/components/shared/AnalyticsCard'
import { useSupportAnalytics } from '@/hooks/admin/useAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'
import dynamic from 'next/dynamic'
import { EmptyState } from '@/components/shared/EmptyState'

const AnalyticsLineChart = dynamic(
  () => import('@/components/admin/analytics/AnalyticsLineChart').then((m) => m.AnalyticsLineChart),
  { ssr: false },
)
const AnalyticsBarChart = dynamic(
  () => import('@/components/admin/analytics/AnalyticsBarChart').then((m) => m.AnalyticsBarChart),
  { ssr: false },
)

function fmtMin(v: number | null): string {
  if (v == null) return '—'
  if (v < 60) return `${v.toFixed(0)} мин`
  return `${(v / 60).toFixed(1)} ч`
}

function mapToBars(m: Record<string, number>): { name: string; value: number }[] {
  return Object.entries(m).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
}

export default function SupportAnalyticsPage() {
  const range = useDateRange('30d')
  const { data, isLoading, isError, refetch } = useSupportAnalytics(range.from, range.to)

  if (isLoading) return <div className="h-96 rounded-2xl motion-shimmer" />
  if (isError && !data) return <QueryErrorCard onRetry={() => void refetch()} />
  if (!data) return <EmptyState size="inline" title="Нет данных" />

  return (
    <div className="space-y-6">
      <DateRangePicker {...range} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <KPICard title="Всего тикетов" value={data.totalTickets} />
        <KPICard title="Открыто" value={data.openTickets} />
        <KPICard title="Первый ответ (медиана)" value={fmtMin(data.medianFirstReplyMinutes)} />
        <KPICard title="Первый ответ (p95)" value={fmtMin(data.p95FirstReplyMinutes)} />
        <KPICard title="Решение (медиана)" value={fmtMin(data.medianResolutionMinutes)} />
        <KPICard
          title="CSAT"
          value={data.avgCsat != null ? `${data.avgCsat.toFixed(2)} / 5 (${data.csatCount})` : '—'}
        />
      </div>

      <AnalyticsCard title="Бэклог по возрасту">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm">
          <div><span className="text-text-muted">&lt; 24ч:</span> {data.backlog.under24h}</div>
          <div><span className="text-text-muted">&lt; 48ч:</span> {data.backlog.under48h}</div>
          <div><span className="text-text-muted">&lt; 7д:</span> {data.backlog.under7d}</div>
          <div><span className="text-state-error">&gt; 7д:</span> {data.backlog.over7d}</div>
        </div>
      </AnalyticsCard>

      <AnalyticsCard title="Тикеты по дням">
        <AnalyticsLineChart
          data={data.timeline}
          xKey="date"
          lines={[{ dataKey: 'value', color: chartColor.blue, name: 'Тикеты' }]}
        />
      </AnalyticsCard>

      {Object.keys(data.byCategory).length > 0 && (
        <AnalyticsCard title="По категориям">
          <AnalyticsBarChart data={mapToBars(data.byCategory)} xKey="name" bars={[{ dataKey: 'value', color: chartColor.indigo, name: 'Тикеты' }]} />
        </AnalyticsCard>
      )}

      {Object.keys(data.bySeverity).length > 0 && (
        <AnalyticsCard title="По важности">
          <AnalyticsBarChart data={mapToBars(data.bySeverity)} xKey="name" bars={[{ dataKey: 'value', color: chartColor.amber, name: 'Тикеты' }]} />
        </AnalyticsCard>
      )}

      {data.agentWorkload.length > 0 && (
        <AnalyticsCard title="Нагрузка агентов">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-text-muted">
                  <th className="text-left py-2 pr-3 font-medium">Агент</th>
                  <th className="text-right py-2 px-2 font-medium">Открытых</th>
                  <th className="text-right py-2 px-2 font-medium">Решено</th>
                  <th className="text-right py-2 pl-2 font-medium">Ср. решение</th>
                </tr>
              </thead>
              <tbody>
                {data.agentWorkload.map((a) => (
                  <tr key={a.agentId} className="border-b last:border-0">
                    <td className="py-2 pr-3 font-medium">{a.agentName}</td>
                    <td className="py-2 px-2 text-right">{a.assignedOpen}</td>
                    <td className="py-2 px-2 text-right">{a.resolvedInPeriod}</td>
                    <td className="py-2 pl-2 text-right text-text-muted">{fmtMin(a.avgResolutionMinutes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AnalyticsCard>
      )}

      {data.isBackfilledDataIncluded && (
        <p className="text-xs text-text-muted">* включены исторические (backfilled) данные</p>
      )}
    </div>
  )
}
