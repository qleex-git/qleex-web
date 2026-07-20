'use client'

// Skeleton replaced with motion-shimmer
import { FunnelChart } from '@/components/admin/analytics/FunnelChart'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { AnalyticsCard } from '@/components/shared/AnalyticsCard'
import { useAnalyticsFunnel } from '@/hooks/admin/useAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'
import { BookingFunnelCard } from '@/components/admin/BookingFunnelCard'
import { EmptyState } from '@/components/shared/EmptyState'

export default function FunnelAnalyticsPage() {
  const range = useDateRange('30d')
  const { data, isLoading, isError, refetch } = useAnalyticsFunnel(range.from, range.to)

  if (isLoading) return <div className="h-96 rounded-2xl motion-shimmer" />
  if (isError && !data) return <QueryErrorCard onRetry={() => void refetch()} />
  if (!data) return <EmptyState size="inline" title="Нет данных" />

  return (
    <div className="space-y-6">
      <DateRangePicker {...range} />

      <AnalyticsCard title="Воронка записи">
        {data.steps.length === 0 ? (
          <EmptyState size="inline" className="py-0" title="Нет данных о воронке. Начните собирать события." />
        ) : (
          <FunnelChart steps={data.steps} />
        )}
      </AnalyticsCard>

      {/* Drop-off analysis */}
      {data.steps.length > 1 && (
        <AnalyticsCard title="Анализ потерь">
          <div className="space-y-3">
            {data.steps.slice(1).map((step, i) => {
              // Wave 11a — `slice(1)` indices map to `i` (0-based of the
              // sliced array) which is `i` in the original from 0..n-1;
              // `data.steps[i]` is the previous step. Under
              // `noUncheckedIndexedAccess` the lookup is `Step | undefined`;
              // the outer `data.steps.length > 1` guard plus loop bound
              // make `prev` definitely defined.
              const prev = data.steps[i]!
              const dropOff = prev.count - step.count
              const dropOffPct = prev.count > 0 ? (dropOff / prev.count) * 100 : 0
              return (
                <div key={step.name} className="flex items-center justify-between text-sm">
                  <span className="text-text-muted">
                    {prev.name} → {step.name}
                  </span>
                  <span className="font-medium text-state-error">
                    -{dropOff} ({dropOffPct.toFixed(1)}% потеря)
                  </span>
                </div>
              )
            })}
          </div>
        </AnalyticsCard>
      )}
    <BookingFunnelCard from={range.from} to={range.to} />
    </div>
  )
}
