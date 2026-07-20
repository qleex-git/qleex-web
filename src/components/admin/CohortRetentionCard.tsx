'use client'

import { useQuery } from '@tanstack/react-query'
import { analyticsApi } from '@/lib/admin-api'
import { AnalyticsCard } from '@/components/shared/AnalyticsCard'
import { EmptyState } from '@/components/shared/EmptyState'

function cellColor(v: number | null): string {
  if (v == null) return ''
  if (v >= 60) return 'bg-emerald-200 text-emerald-900 dark:bg-emerald-500/30 dark:text-emerald-100'
  if (v >= 40) return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200'
  if (v >= 20) return 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200'
  if (v > 0) return 'bg-orange-100 text-orange-800 dark:bg-orange-500/10 dark:text-orange-200'
  return 'bg-surface-tinted text-text-muted'
}

/** Signup-month retention cohorts — % of each cohort still booking k months later. */
export function CohortRetentionCard({ from, to }: { from: string; to: string }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['analytics', 'cohorts', from, to],
    queryFn: () => analyticsApi.cohorts(from, to).then((r) => r.data.data!),
  })

  return (
    <AnalyticsCard title="Удержание по когортам (месяц регистрации)">
      {isLoading && <div className="h-40 rounded-xl motion-shimmer" />}
      {isError && <p className="text-sm text-state-error">Не удалось загрузить</p>}
      {data && data.cohorts.length === 0 && <EmptyState size="inline" className="py-0" title="Нет данных" />}
      {data && data.cohorts.length > 0 && (
        <div className="overflow-x-auto">
          <table className="text-xs">
            <thead>
              <tr className="text-text-muted">
                <th className="px-2 py-1 text-left font-medium">Когорта</th>
                <th className="px-2 py-1 text-right font-medium">Размер</th>
                {Array.from({ length: data.maxOffset + 1 }, (_, i) => (
                  <th key={i} className="px-2 py-1 text-center font-medium">М{i}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.cohorts.map((c) => (
                <tr key={c.cohortMonth}>
                  <td className="px-2 py-1 font-medium">{c.cohortMonth}</td>
                  <td className="px-2 py-1 text-right text-text-muted">{c.size}</td>
                  {Array.from({ length: data.maxOffset + 1 }, (_, i) => {
                    const v = c.retention[i] ?? null
                    return (
                      <td key={i} className="p-0.5">
                        <div className={`rounded px-1.5 py-1 text-center ${cellColor(v)}`}>
                          {v == null ? '' : `${v.toFixed(0)}%`}
                        </div>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AnalyticsCard>
  )
}
