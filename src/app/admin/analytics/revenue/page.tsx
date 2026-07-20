'use client'

// Skeleton replaced with motion-shimmer
import { MoneyKPICard } from '@/components/admin/analytics/MoneyKPICard'
import { KPICard } from '@/components/admin/analytics/KPICard'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { chartColor } from '@/components/admin/analytics/chartPalette'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { AnalyticsCard } from '@/components/shared/AnalyticsCard'
import { useAnalyticsRevenue, useAnalyticsOverview } from '@/hooks/admin/useAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'
import { formatKopecks } from '@/lib/format'
import { BookingSourceCard } from '@/components/admin/BookingSourceCard'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { EmptyState } from '@/components/shared/EmptyState'

const AnalyticsLineChart = dynamic(
  () => import('@/components/admin/analytics/AnalyticsLineChart').then((m) => m.AnalyticsLineChart),
  { ssr: false },
)
const AnalyticsPieChart = dynamic(
  () => import('@/components/admin/analytics/AnalyticsPieChart').then((m) => m.AnalyticsPieChart),
  { ssr: false },
)

export default function RevenuePage() {
  const range = useDateRange('30d')
  const { data, isLoading, isError, refetch } = useAnalyticsRevenue(range.from, range.to)
  const overview = useAnalyticsOverview(range.from, range.to).data

  if (isLoading) return <div className="h-96 rounded-2xl motion-shimmer" />
  if (isError && !data) return <QueryErrorCard onRetry={() => void refetch()} />
  if (!data) return <EmptyState size="inline" title="Нет данных" />

  // Booking-derived ("по броням") — real numbers even in Offline Settlement Mode.
  // Optional chaining + ?? 0 so a pre-deploy backend payload still renders.
  const grossRevenue = data.masterRevenueGrossKopecks ?? 0
  const commission = data.platformCommissionKopecks ?? 0
  // Derive from gross−commission when the field is absent (pre-deploy payload) so net never
  // silently overstates: it tracks whatever commission we actually show, not an assumed 0.
  const masterNet = data.masterNetKopecks ?? grossRevenue - commission
  const paidOut = data.masterPaidOutKopecks ?? 0
  const pendingPayout = data.masterPendingPayoutKopecks ?? 0
  const bookedPipeline = data.bookedPipelineKopecks ?? 0
  const noShowLost = data.noShowLostGrossKopecks ?? 0
  const noShowCount = data.noShowCount ?? 0

  return (
    <div className="space-y-6">
      <DateRangePicker {...range} />

      {/* Exec strip — cross-cutting top-line KPIs (Fresha/Booksy style) with period deltas. */}
      <AnalyticsCard title="Сводка">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          <MoneyKPICard title="Выручка" kopecks={grossRevenue} delta={data.deltaMasterRevenueGross} />
          <MoneyKPICard title="GMV" kopecks={data.gmvKopecks} delta={data.deltaGmv} />
          <MoneyKPICard title="Будущая выручка" kopecks={bookedPipeline} />
          <KPICard title="Активных мастеров" value={overview?.activeMasters ?? 0} delta={overview?.deltaMasters} />
          <KPICard title="Новых клиентов" value={overview?.newUsersInPeriod ?? 0} delta={overview?.deltaUsers} />
          <KPICard title="Записей" value={overview?.bookingsInPeriod ?? 0} delta={overview?.deltaBookings} />
          <KPICard
            title="Completion"
            value={overview?.completionRate != null ? `${overview.completionRate.toFixed(0)}%` : '—'}
            delta={overview?.deltaCompletionRate}
          />
          <MoneyKPICard title="Потери (неявки)" kopecks={noShowLost} />
        </div>
      </AnalyticsCard>

      {/* Realized revenue from completed bookings — present with or without payments. */}
      <AnalyticsCard title="Выручка по бронированиям (реальные суммы)">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <MoneyKPICard
            title="Выручка мастеров"
            kopecks={grossRevenue}
            delta={data.deltaMasterRevenueGross}
          />
          <MoneyKPICard title="Наша комиссия" kopecks={commission} />
          <MoneyKPICard title="Чистая мастерам" kopecks={masterNet} />
          <MoneyKPICard title="Выплачено" kopecks={paidOut} />
          <MoneyKPICard title="Не выплачено" kopecks={pendingPayout} />
        </div>
      </AnalyticsCard>

      {/* Payment settlement + operational money signals. GMV is real 0 offline. */}
      <AnalyticsCard title="Платежи и операции">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <MoneyKPICard title="GMV (по платежам)" kopecks={data.gmvKopecks} delta={data.deltaGmv} />
          <MoneyKPICard title="Возвраты" kopecks={data.refundsKopecks} />
          <MoneyKPICard title="Средний чек" kopecks={data.avgTransactionKopecks} />
          <MoneyKPICard title="Будущая выручка" kopecks={bookedPipeline} />
          <MoneyKPICard title="Потери (неявки)" kopecks={noShowLost} />
        </div>
      </AnalyticsCard>

      <BookingSourceCard from={range.from} to={range.to} />

      <AnalyticsCard title="Выручка по дням">
        <AnalyticsLineChart
          data={data.revenueTimeline}
          xKey="date"
          lines={[
            { dataKey: 'masterRevenueGrossKopecks', color: chartColor.indigo, name: 'Выручка (броней)' },
            { dataKey: 'gmvKopecks', color: chartColor.success, name: 'GMV (платежи)' },
          ]}
        />
      </AnalyticsCard>

      {data.paymentMethodBreakdown.length > 0 && (
        <AnalyticsCard title="Способы оплаты">
          <AnalyticsPieChart
            data={data.paymentMethodBreakdown.map((p) => ({ name: p.method, value: p.count }))}
          />
        </AnalyticsCard>
      )}

      {data.topMastersByRevenue.length > 0 && (
        <AnalyticsCard title="Топ мастеров по выручке">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-text-muted">
                  <th className="text-left py-2 pr-3 font-medium">#</th>
                  <th className="text-left py-2 pr-3 font-medium">Мастер</th>
                  <th className="text-left py-2 pr-3 font-medium">Город</th>
                  <th className="text-right py-2 px-2 font-medium">Выручка (броней)</th>
                  <th className="text-right py-2 px-2 font-medium">GMV (платежи)</th>
                  <th className="text-right py-2 pl-2 font-medium">Транзакций</th>
                </tr>
              </thead>
              <tbody>
                {data.topMastersByRevenue.map((m, i) => (
                  <tr key={m.masterId} className="border-b last:border-0">
                    <td className="py-2.5 pr-3 text-text-muted">{i + 1}</td>
                    <td className="py-2.5 pr-3 font-medium">
                      <Link href={`/admin/analytics/masters/${m.masterId}`} className="hover:underline">
                        {m.displayName}
                      </Link>
                    </td>
                    <td className="py-2.5 pr-3 text-text-muted">{m.city}</td>
                    <td className="py-2.5 px-2 text-right">{formatKopecks(m.masterRevenueGrossKopecks ?? 0)}</td>
                    <td className="py-2.5 px-2 text-right">{formatKopecks(m.gmvKopecks)}</td>
                    <td className="py-2.5 pl-2 text-right">{m.transactionsCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AnalyticsCard>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <KPICard title="Транзакций" value={data.transactionCount} />
        <KPICard title="Неявок" value={noShowCount} />
      </div>
    </div>
  )
}
