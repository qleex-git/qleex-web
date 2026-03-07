'use client'

import { Skeleton } from '@/components/ui/skeleton'
import { KPICard } from '@/components/admin/analytics/KPICard'
import { FunnelChart } from '@/components/admin/analytics/FunnelChart'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { useAnalyticsOverview, useAnalyticsRealtime } from '@/hooks/admin/useAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'
import { Users, CalendarDays, CheckCircle2, Sparkles, Activity } from 'lucide-react'

export default function AnalyticsOverviewPage() {
  const range = useDateRange('30d')
  const { data, isLoading, isError, refetch } = useAnalyticsOverview(range.from, range.to)
  const { data: realtime } = useAnalyticsRealtime()

  if (isLoading) return <AnalyticsSkeleton />

  if (isError && !data) return <QueryErrorCard onRetry={() => void refetch()} />

  if (!data) return <p className="text-muted-foreground">Нет данных</p>

  return (
    <div className="space-y-6">
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur pb-3 -mx-4 px-4 md:mx-0 md:px-0">
        <DateRangePicker {...range} />
      </div>

      {/* Realtime banner */}
      {realtime && (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-sm">
          <Activity size={16} className="text-emerald-600 animate-pulse" />
          <span>
            <b>{realtime.activeUsersNow}</b> онлайн сейчас &middot;{' '}
            <b>{realtime.bookingsCreatedToday}</b> записей сегодня &middot;{' '}
            <b>{realtime.pendingBookings}</b> ожидают подтверждения
          </span>
        </div>
      )}

      {/* KPI grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KPICard
          title="Пользователи"
          value={data.totalUsers}
          delta={data.deltaUsers}
          icon={<Users size={16} />}
        />
        <KPICard
          title="Записи за период"
          value={data.bookingsInPeriod}
          delta={data.deltaBookings}
          icon={<CalendarDays size={16} />}
        />
        <KPICard
          title="Completion Rate"
          value={`${data.completionRate.toFixed(1)}%`}
          delta={data.deltaCompletionRate}
          icon={<CheckCircle2 size={16} />}
        />
        <KPICard
          title="Активные мастера"
          value={data.activeMasters}
          delta={data.deltaMasters}
          icon={<Sparkles size={16} />}
        />
      </div>

      {/* Additional KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KPICard title="Новые за период" value={data.newUsersInPeriod} />
        <KPICard title="Активных сегодня" value={data.activeUsersToday} />
        <KPICard title="Всего записей" value={data.totalBookings} />
        <KPICard
          title="Avg подтверждение"
          value={data.avgConfirmMinutes != null ? `${data.avgConfirmMinutes.toFixed(0)} мин` : '—'}
        />
      </div>

      {/* Funnel */}
      {data.funnelSummary && data.funnelSummary.steps.length > 0 && (
        <div className="rounded-2xl border bg-card p-5">
          <h2 className="text-sm font-semibold mb-4">Воронка записи</h2>
          <FunnelChart steps={data.funnelSummary.steps} />
        </div>
      )}
    </div>
  )
}

function AnalyticsSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-10 w-64" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  )
}
