'use client'

import { Skeleton } from '@/components/ui/skeleton'
import { KPICard } from '@/components/admin/analytics/KPICard'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { useAnalyticsMasters, useAnalyticsOnboarding } from '@/hooks/admin/useAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'
import Link from 'next/link'
import dynamic from 'next/dynamic'

const FunnelChart = dynamic(
  () => import('@/components/admin/analytics/FunnelChart').then((m) => m.FunnelChart),
  { ssr: false },
)

export default function MastersAnalyticsPage() {
  const range = useDateRange('30d')
  const { data, isLoading, isError, refetch } = useAnalyticsMasters(range.from, range.to)
  const { data: onboarding } = useAnalyticsOnboarding(range.from, range.to)

  if (isLoading) return <Skeleton className="h-96 rounded-2xl" />
  if (isError && !data) return <QueryErrorCard onRetry={() => void refetch()} />
  if (!data) return <p className="text-muted-foreground">Нет данных</p>

  return (
    <div className="space-y-6">
      <DateRangePicker {...range} />

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <KPICard title="Активные мастера" value={data.totalActive} />
        <KPICard title="Новых за период" value={data.newInPeriod} />
        <KPICard title="Avg записей/мастер" value={data.avgBookingsPerMaster.toFixed(1)} />
      </div>

      {/* Top masters table */}
      <div className="rounded-2xl border bg-card p-5">
        <h2 className="text-sm font-semibold mb-4">Рейтинг мастеров</h2>
        {data.topMasters.length === 0 ? (
          <p className="text-sm text-muted-foreground">Нет данных</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="text-left py-2 pr-3 font-medium">#</th>
                  <th className="text-left py-2 pr-3 font-medium">Мастер</th>
                  <th className="text-left py-2 pr-3 font-medium">Город</th>
                  <th className="text-right py-2 px-2 font-medium">Записи</th>
                  <th className="text-right py-2 px-2 font-medium">Завершено</th>
                  <th className="text-right py-2 px-2 font-medium">Completion</th>
                  <th className="text-right py-2 pl-2 font-medium">Avg ответ</th>
                </tr>
              </thead>
              <tbody>
                {data.topMasters.map((m, i) => {
                  const mid = (m as { masterId?: string }).masterId
                  return (
                  <tr key={mid ?? i} className="border-b last:border-0">
                    <td className="py-2.5 pr-3 text-muted-foreground">{i + 1}</td>
                    <td className="py-2.5 pr-3 font-medium">
                      {mid ? (
                        <Link href={`/admin/analytics/masters/${mid}`} className="hover:underline">
                          {m.displayName}
                        </Link>
                      ) : (
                        m.displayName
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-muted-foreground">{m.city}</td>
                    <td className="py-2.5 px-2 text-right">{m.totalBookings}</td>
                    <td className="py-2.5 px-2 text-right">{m.completedBookings}</td>
                    <td className="py-2.5 px-2 text-right">
                      {(m.completionRate as number | null) != null ? `${m.completionRate.toFixed(0)}%` : '—'}
                    </td>
                    <td className="py-2.5 pl-2 text-right text-muted-foreground">
                      {m.avgResponseMinutes != null ? `${m.avgResponseMinutes.toFixed(0)} мин` : '—'}
                    </td>
                  </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Onboarding funnel */}
      {onboarding && onboarding.steps.length > 0 && (
        <div className="rounded-2xl border bg-card p-5">
          <h2 className="text-sm font-semibold mb-4">Воронка онбординга мастеров</h2>
          <FunnelChart steps={onboarding.steps.map((s) => ({
            ...s,
            conversionFromPrevious: s.conversionFromPrevious ?? undefined,
            conversionFromFirst: s.conversionFromFirst ?? undefined,
          }))} />
        </div>
      )}
    </div>
  )
}
