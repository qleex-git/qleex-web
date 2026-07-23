'use client'

// Skeleton replaced with motion-shimmer
import { KPICard } from '@/components/admin/analytics/KPICard'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { AnalyticsCard } from '@/components/shared/AnalyticsCard'
import { useSearchAnalytics } from '@/hooks/admin/useAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'
import { EmptyState } from '@/components/shared/EmptyState'

export default function SearchAnalyticsPage() {
  const range = useDateRange('30d')
  const { data, isLoading, isError, refetch } = useSearchAnalytics(range.from, range.to)

  if (isLoading) return <div className="h-96 rounded-2xl motion-shimmer" />
  if (isError && !data) return <QueryErrorCard onRetry={() => void refetch()} />
  if (!data) return <EmptyState size="inline" title="Нет данных" />

  if (!data.ready) {
    return (
      <div className="space-y-6">
        <DateRangePicker {...range} />
        <div className="rounded-lg border border-state-warning/30 bg-state-warning/10 p-6 text-center">
          <p className="text-xl font-medium text-state-warning">Данные ещё собираются</p>
          <p className="mt-2 text-sm text-state-warning">
            Поисковая аналитика станет доступна после накопления достаточного объёма событий.
          </p>
          {data.readinessDetail && (
            <div className="mt-4 text-xs text-state-warning space-y-1">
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
        <AnalyticsCard title="Топ запросов">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-text-muted">
                  <th className="text-left py-2 pr-3 font-medium">#</th>
                  <th className="text-left py-2 pr-3 font-medium">Запрос</th>
                  <th className="text-right py-2 pl-2 font-medium">Кол-во</th>
                </tr>
              </thead>
              <tbody>
                {data.topQueries.map((q, i) => (
                  <tr key={q.query} className="border-b last:border-0">
                    <td className="py-2 pr-3 text-text-muted">{i + 1}</td>
                    <td className="py-2 pr-3 font-medium">{q.query}</td>
                    <td className="py-2 pl-2 text-right">{q.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AnalyticsCard>
      )}

      {data.noResultQueries.length > 0 && (
        <AnalyticsCard title="Запросы без результатов">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-text-muted">
                  <th className="text-left py-2 pr-3 font-medium">#</th>
                  <th className="text-left py-2 pr-3 font-medium">Запрос</th>
                  <th className="text-right py-2 pl-2 font-medium">Кол-во</th>
                </tr>
              </thead>
              <tbody>
                {data.noResultQueries.map((q, i) => (
                  <tr key={q.query} className="border-b last:border-0">
                    <td className="py-2 pr-3 text-text-muted">{i + 1}</td>
                    <td className="py-2 pr-3 font-medium">{q.query}</td>
                    <td className="py-2 pl-2 text-right">{q.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AnalyticsCard>
      )}
    </div>
  )
}
