'use client'

import { Skeleton } from '@/components/ui/skeleton'
import { FunnelChart } from '@/components/admin/analytics/FunnelChart'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { useAnalyticsFunnel } from '@/hooks/admin/useAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'

export default function FunnelAnalyticsPage() {
  const range = useDateRange('30d')
  const { data, isLoading, isError, refetch } = useAnalyticsFunnel(range.from, range.to)

  if (isLoading) return <Skeleton className="h-96 rounded-2xl" />
  if (isError && !data) return <QueryErrorCard onRetry={() => void refetch()} />
  if (!data) return <p className="text-muted-foreground">Нет данных</p>

  return (
    <div className="space-y-6">
      <DateRangePicker {...range} />

      <div className="rounded-2xl border bg-card p-5">
        <h2 className="text-sm font-semibold mb-4">Воронка записи</h2>
        {data.steps.length === 0 ? (
          <p className="text-sm text-muted-foreground">Нет данных о воронке. Начните собирать события.</p>
        ) : (
          <FunnelChart steps={data.steps} />
        )}
      </div>

      {/* Drop-off analysis */}
      {data.steps.length > 1 && (
        <div className="rounded-2xl border bg-card p-5">
          <h2 className="text-sm font-semibold mb-4">Анализ потерь</h2>
          <div className="space-y-3">
            {data.steps.slice(1).map((step, i) => {
              const prev = data.steps[i]
              const dropOff = prev.count - step.count
              const dropOffPct = prev.count > 0 ? (dropOff / prev.count) * 100 : 0
              return (
                <div key={step.name} className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">
                    {prev.name} → {step.name}
                  </span>
                  <span className="font-medium text-red-500">
                    -{dropOff} ({dropOffPct.toFixed(1)}% потеря)
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
