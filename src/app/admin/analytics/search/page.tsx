'use client'

import { Skeleton } from '@/components/ui/skeleton'
import { KPICard } from '@/components/admin/analytics/KPICard'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { useSearchAnalytics } from '@/hooks/admin/useAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'

export default function SearchAnalyticsPage() {
  const range = useDateRange('30d')
  const { data, isLoading, isError, refetch } = useSearchAnalytics(range.from, range.to)

  if (isLoading) return <Skeleton className="h-96 rounded-2xl" />
  if (isError && !data) return <QueryErrorCard onRetry={() => void refetch()} />
  if (!data) return <p className="text-muted-foreground">Нет данных</p>

  if (!data.ready) {
    return (
      <div className="space-y-6">
        <DateRangePicker {...range} />
        <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-6 text-center dark:border-yellow-800 dark:bg-yellow-950">
          <p className="text-lg font-medium text-yellow-800 dark:text-yellow-200">Данные ещё собираются</p>
          <p className="mt-2 text-sm text-yellow-600 dark:text-yellow-400">
            Поисковая аналитика станет доступна после накопления достаточного объёма событий.
          </p>
          {data.readinessDetail && (
            <div className="mt-4 text-xs text-yellow-600 dark:text-yellow-400 space-y-1">
              <p>Наличие событий: {data.readinessDetail.requiredEventsPresent ? 'Да' : 'Нет'}</p>
              <p>Макс. пропуск свойств: {(data.readinessDetail.maxMissingPropRate * 100).toFixed(1)}%</p>
              <p>Покрытие категорий: {(data.readinessDetail.searchCategoryCoverage * 100).toFixed(1)}%</p>
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <DateRangePicker {...range} />

      <KPICard title="Всего поисков" value={data.totalSearches} />

      {data.topQueries.length > 0 && (
        <div className="rounded-2xl border bg-card p-5">
          <h2 className="text-sm font-semibold mb-3">Топ запросов</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="text-left py-2 pr-3 font-medium">#</th>
                  <th className="text-left py-2 pr-3 font-medium">Запрос</th>
                  <th className="text-right py-2 pl-2 font-medium">Кол-во</th>
                </tr>
              </thead>
              <tbody>
                {data.topQueries.map((q, i) => (
                  <tr key={q.query} className="border-b last:border-0">
                    <td className="py-2 pr-3 text-muted-foreground">{i + 1}</td>
                    <td className="py-2 pr-3 font-medium">{q.query}</td>
                    <td className="py-2 pl-2 text-right">{q.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {data.noResultQueries.length > 0 && (
        <div className="rounded-2xl border bg-card p-5">
          <h2 className="text-sm font-semibold mb-3">Запросы без результатов</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="text-left py-2 pr-3 font-medium">#</th>
                  <th className="text-left py-2 pr-3 font-medium">Запрос</th>
                  <th className="text-right py-2 pl-2 font-medium">Кол-во</th>
                </tr>
              </thead>
              <tbody>
                {data.noResultQueries.map((q, i) => (
                  <tr key={q.query} className="border-b last:border-0">
                    <td className="py-2 pr-3 text-muted-foreground">{i + 1}</td>
                    <td className="py-2 pr-3 font-medium">{q.query}</td>
                    <td className="py-2 pl-2 text-right">{q.count}</td>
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
