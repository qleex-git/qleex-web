'use client'

import { KPICard } from '@/components/admin/analytics/KPICard'
import { FunnelChart } from '@/components/admin/analytics/FunnelChart'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { useAnalyticsOverview, useAnalyticsRealtime } from '@/hooks/admin/useAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'
import { AnalyticsCard } from '@/components/shared/AnalyticsCard'
import { Users, CalendarDays, CheckCircle2, Sparkles, Activity } from 'lucide-react'
import { EmptyState } from '@/components/shared/EmptyState'

export default function AnalyticsOverviewPage() {
  const range = useDateRange('30d')
  const { data, isLoading, isError, refetch } = useAnalyticsOverview(range.from, range.to)
  const { data: realtime } = useAnalyticsRealtime()

  if (isLoading) return <AnalyticsSkeleton />
  if (isError && !data) return <QueryErrorCard onRetry={() => void refetch()} />
  if (!data) return <EmptyState size="inline" title="Нет данных" />

  return (
    <div className="space-y-6">
      {/* Ambient gradient */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-64 -z-10"
        style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(var(--raw-violet-rgb),0.08) 0%, transparent 70%)' }}
      />

      <div className="sticky top-0 z-10 bg-surface-base/95 backdrop-blur pb-3">
        <DateRangePicker {...range} />
      </div>

      {/* Realtime banner */}
      {realtime && (
        <div className="flex items-center gap-3 rounded-2xl border border-state-success/30 bg-state-success/5 p-3 text-sm">
          <Activity size={16} className="text-state-success animate-pulse" />
          <span className="text-foreground">
            <b>{realtime.activeUsersNow}</b> онлайн сейчас &middot;{' '}
            <b>{realtime.bookingsCreatedToday}</b> записей сегодня &middot;{' '}
            <b>{realtime.pendingBookings}</b> ожидают подтверждения
          </span>
        </div>
      )}

      {/* KPI grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KPICard title="Пользователи" value={data.totalUsers} delta={data.deltaUsers} icon={<Users size={16} />} />
        <KPICard title="Записи за период" value={data.bookingsInPeriod} delta={data.deltaBookings} icon={<CalendarDays size={16} />} />
        <KPICard title="Completion Rate" value={`${(data.completionRate ?? 0).toFixed(1)}%`} delta={data.deltaCompletionRate} icon={<CheckCircle2 size={16} />} />
        <KPICard title="Активные мастера" value={data.activeMasters} delta={data.deltaMasters} icon={<Sparkles size={16} />} />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KPICard title="Новые за период" value={data.newUsersInPeriod} />
        <KPICard title="Активных сегодня" value={data.activeUsersToday} />
        <KPICard title="Всего записей" value={data.totalBookings} />
        <KPICard title="Avg подтверждение" value={data.avgConfirmMinutes != null ? `${data.avgConfirmMinutes.toFixed(0)} мин` : '—'} />
      </div>

      {/* Funnel */}
      {data.funnelSummary && data.funnelSummary.steps.length > 0 && (
        <AnalyticsCard title="Воронка записи">
          <FunnelChart steps={data.funnelSummary.steps} />
        </AnalyticsCard>
      )}
    </div>
  )
}

function AnalyticsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-10 w-64 rounded-lg motion-shimmer" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-24 rounded-2xl motion-shimmer" />
        ))}
      </div>
      <div className="h-64 rounded-2xl motion-shimmer" />
    </div>
  )
}
