'use client'

import { Skeleton } from '@/components/ui/skeleton'
import { KPICard } from '@/components/admin/analytics/KPICard'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { useAnalyticsServices } from '@/hooks/admin/useAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'

export default function ServicesAnalyticsPage() {
  const range = useDateRange('30d')
  const { data, isLoading, isError, refetch } = useAnalyticsServices(range.from, range.to)

  if (isLoading) return <Skeleton className="h-96 rounded-2xl" />
  if (isError && !data) return <QueryErrorCard onRetry={() => void refetch()} />
  if (!data) return <p className="text-muted-foreground">Нет данных</p>

  return (
    <div className="space-y-6">
      <DateRangePicker {...range} />

      <div className="grid grid-cols-2 gap-3">
        <KPICard title="Avg цена" value={`${data.avgPrice} ₽`} />
        <KPICard title="Avg длительность" value={`${data.avgDurationMinutes} мин`} />
      </div>

      <div className="rounded-2xl border bg-card p-5">
        <h2 className="text-sm font-semibold mb-4">Популярные услуги</h2>
        {data.topServices.length === 0 ? (
          <p className="text-sm text-muted-foreground">Нет данных</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="text-left py-2 pr-3 font-medium">#</th>
                  <th className="text-left py-2 pr-3 font-medium">Услуга</th>
                  <th className="text-right py-2 px-2 font-medium">Записи</th>
                  <th className="text-right py-2 px-2 font-medium">Завершено</th>
                  <th className="text-right py-2 px-2 font-medium">Avg цена</th>
                  <th className="text-right py-2 pl-2 font-medium">Avg время</th>
                </tr>
              </thead>
              <tbody>
                {data.topServices.map((s, i) => (
                  <tr key={i} className="border-b last:border-0">
                    <td className="py-2.5 pr-3 text-muted-foreground">{i + 1}</td>
                    <td className="py-2.5 pr-3 font-medium">{s.name}</td>
                    <td className="py-2.5 px-2 text-right">{s.totalBookings}</td>
                    <td className="py-2.5 px-2 text-right">{s.completedBookings}</td>
                    <td className="py-2.5 px-2 text-right">{s.avgPrice} ₽</td>
                    <td className="py-2.5 pl-2 text-right text-muted-foreground">{s.avgDurationMinutes} мин</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
