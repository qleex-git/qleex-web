'use client'

import { useSupportAnalytics } from '@/hooks/support/useSupportAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'
import { KPICard } from '@/components/admin/analytics/KPICard'
import { AnalyticsLineChart } from '@/components/admin/analytics/AnalyticsLineChart'
import { AnalyticsPieChart } from '@/components/admin/analytics/AnalyticsPieChart'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'

export default function SupportAnalyticsPage() {
  const range = useDateRange('30d')
  const { data, isLoading } = useSupportAnalytics(range.from, range.to)

  if (isLoading) return <div className="p-6">Загрузка...</div>
  if (!data) return <div className="p-6">Нет данных</div>

  const categoryData = Object.entries(data.byCategory).map(([name, value]) => ({ name, value }))
  const severityData = Object.entries(data.bySeverity).map(([name, value]) => ({ name, value }))

  return (
    <div className="space-y-6">
      <div className="sticky top-0 z-10 bg-surface-base/95 backdrop-blur pb-3 -mx-4 px-4 md:mx-0 md:px-0">
        <DateRangePicker {...range} />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KPICard title="Открыто сейчас" value={data.openTickets} />
        <KPICard title="Всего за период" value={data.totalTickets} />
        <KPICard title="Ср. первый ответ" value={data.avgFirstReplyMinutes ? `${Math.round(data.avgFirstReplyMinutes)} мин` : '—'} />
        <KPICard title="Медиана решения" value={data.medianResolutionMinutes ? `${Math.round(data.medianResolutionMinutes)} мин` : '—'} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold">Объём тикетов</h2>
          <AnalyticsLineChart
            data={data.timeline}
            xKey="date"
            lines={[{ dataKey: 'value', color: '#3b82f6', name: 'Тикеты' }]}
          />
        </div>
        <div className="rounded-2xl border bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold">По категориям</h2>
          <AnalyticsPieChart data={categoryData} />
        </div>
      </div>

      {severityData.length > 0 && (
        <div className="rounded-2xl border bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold">По серьёзности</h2>
          <AnalyticsPieChart data={severityData} />
        </div>
      )}

      {/* Backlog */}
      <div>
        <h2 className="mb-3 text-sm font-semibold">Бэклог открытых тикетов</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <KPICard title="< 24ч" value={data.backlog.under24h} />
          <KPICard title="24-48ч" value={data.backlog.under48h} />
          <KPICard title="2-7д" value={data.backlog.under7d} />
          <KPICard title="> 7д" value={data.backlog.over7d} />
          <KPICard title="Без назначения" value={data.backlog.unassigned} />
        </div>
      </div>

      {/* Workload */}
      {data.agentWorkload.length > 0 && (
        <div>
          <h2 className="mb-3 text-sm font-semibold">Текущая нагрузка</h2>
          <div className="overflow-x-auto rounded-2xl border bg-white">
            <table className="w-full text-sm">
              <thead className="bg-surface-tinted">
                <tr>
                  <th className="p-3 text-left">Агент</th>
                  <th className="p-3 text-right">Открытых</th>
                  <th className="p-3 text-right">Решено</th>
                  <th className="p-3 text-right">Ср. решение</th>
                </tr>
              </thead>
              <tbody>
                {data.agentWorkload.map(agent => (
                  <tr key={agent.agentId} className="border-t">
                    <td className="p-3">{agent.agentName}</td>
                    <td className="p-3 text-right">{agent.assignedOpen}</td>
                    <td className="p-3 text-right">{agent.resolvedInPeriod}</td>
                    <td className="p-3 text-right">{agent.avgResolutionMinutes ? `${Math.round(agent.avgResolutionMinutes)} мин` : '—'}</td>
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
