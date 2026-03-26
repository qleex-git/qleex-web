'use client'

import { useMasterDashboard, useMasterServiceBreakdown, useMasterPeakTimes } from '@/hooks/useMasterAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'
import { KPICard } from '@/components/admin/analytics/KPICard'
import { AnalyticsLineChart } from '@/components/admin/analytics/AnalyticsLineChart'
import { AnalyticsBarChart } from '@/components/admin/analytics/AnalyticsBarChart'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'

export default function MasterAnalyticsPage() {
  const range = useDateRange('30d')
  const { data: dashboard, isLoading } = useMasterDashboard(range.from, range.to)
  const { data: services } = useMasterServiceBreakdown(range.from, range.to)
  const { data: peakTimes } = useMasterPeakTimes(range.from, range.to)

  if (isLoading) return <div className="p-6">Загрузка...</div>
  if (!dashboard) return <div className="p-6">Нет данных</div>

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Аналитика</h1>
        <DateRangePicker {...range} />
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <KPICard title="Записи" value={dashboard.totalBookings} delta={dashboard.deltaBookings} />
        <KPICard title="Выручка" value={`${Math.round(dashboard.gmvKopecks / 100)} ₽`} delta={dashboard.deltaGmvPercent} />
        <KPICard title="Завершено" value={dashboard.completionRate != null ? `${Math.round(dashboard.completionRate)}%` : '—'} />
        <KPICard title="Клиентов" value={dashboard.uniqueClients} />
        <KPICard title="Рейтинг" value={dashboard.avgRating != null ? dashboard.avgRating.toFixed(1) : '—'} delta={dashboard.deltaAvgRating} />
      </div>

      {/* Lifetime metric */}
      {dashboard.lifetimeRepeatClientRate != null && (
        <div className="rounded-lg border p-4">
          <span className="text-sm text-muted-foreground">Возврат клиентов (за всё время)</span>
          <span className="ml-2 text-lg font-semibold">{Math.round(dashboard.lifetimeRepeatClientRate)}%</span>
        </div>
      )}

      {/* Timelines */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <h2 className="mb-3 font-semibold">Записи</h2>
          <AnalyticsLineChart data={dashboard.bookingTimeline} xKey="date" lines={[{ dataKey: 'value', color: 'hsl(var(--primary))', name: 'Записи' }]} />
        </div>
        <div>
          <h2 className="mb-3 font-semibold">Выручка (₽)</h2>
          <AnalyticsLineChart data={dashboard.revenueTimeline.map(p => ({ ...p, value: Math.round(p.value / 100) }))} xKey="date" lines={[{ dataKey: 'value', color: 'hsl(var(--primary))', name: 'Выручка' }]} />
        </div>
      </div>

      {/* Service breakdown */}
      {services && services.services.length > 0 && (
        <div>
          <h2 className="mb-3 font-semibold">Услуги</h2>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-secondary/50">
                <tr>
                  <th className="p-3 text-left">Услуга</th>
                  <th className="p-3 text-right">Записи</th>
                  <th className="p-3 text-right">Выручка</th>
                  <th className="p-3 text-right">Рейтинг</th>
                </tr>
              </thead>
              <tbody>
                {services.services.map(s => (
                  <tr key={s.serviceId} className="border-t">
                    <td className="p-3">{s.name}</td>
                    <td className="p-3 text-right">{s.bookings}</td>
                    <td className="p-3 text-right">{Math.round(s.revenueKopecks / 100)} ₽</td>
                    <td className="p-3 text-right">{s.avgRating != null ? s.avgRating.toFixed(1) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Peak times */}
      {peakTimes && (
        <div className="grid gap-6 lg:grid-cols-2">
          {peakTimes.peakHours.length > 0 && (
            <div>
              <h2 className="mb-3 font-semibold">Пиковые часы</h2>
              <AnalyticsBarChart data={peakTimes.peakHours.map(h => ({ name: `${h.hour}:00`, value: h.count }))} xKey="name" bars={[{ dataKey: 'value', color: 'hsl(var(--primary))', name: 'Записи' }]} />
            </div>
          )}
          {peakTimes.peakDays.length > 0 && (
            <div>
              <h2 className="mb-3 font-semibold">Пиковые дни</h2>
              <AnalyticsBarChart data={peakTimes.peakDays.map(d => ({ name: d.day, value: d.count }))} xKey="name" bars={[{ dataKey: 'value', color: 'hsl(var(--primary))', name: 'Записи' }]} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
