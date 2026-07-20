'use client'

import { useParams } from 'next/navigation'
// Skeleton replaced with motion-shimmer
import { KPICard } from '@/components/admin/analytics/KPICard'
import { MoneyKPICard } from '@/components/admin/analytics/MoneyKPICard'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { chartColor } from '@/components/admin/analytics/chartPalette'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { AnalyticsCard } from '@/components/shared/AnalyticsCard'
import { useAdminMasterDetail } from '@/hooks/admin/useAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'
import { showCommissionUi } from '@/lib/payment-visibility'
import { MasterActivitySections } from '@/components/admin/MasterActivitySections'
import { MasterCapacitySections } from '@/components/admin/MasterCapacitySections'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { EmptyState } from '@/components/shared/EmptyState'

const AnalyticsLineChart = dynamic(
  () => import('@/components/admin/analytics/AnalyticsLineChart').then((m) => m.AnalyticsLineChart),
  { ssr: false },
)

export default function PerMasterDetailPage() {
  const { id } = useParams<{ id: string }>()
  const range = useDateRange('30d')
  const { data, isLoading, isError, refetch } = useAdminMasterDetail(id, range.from, range.to)

  if (isLoading) return <div className="h-96 rounded-2xl motion-shimmer" />
  if (isError && !data) return <QueryErrorCard onRetry={() => void refetch()} />
  if (!data) return <EmptyState size="inline" title="Нет данных" />

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/admin/analytics/masters" className="text-sm text-text-text-muted hover:underline">
          ← Мастера
        </Link>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <h2 className="text-xl font-bold">{data.displayName}</h2>
        {data.city && <span className="text-sm text-text-muted">{data.city}</span>}
        {data.isActive ? (
          <span className="text-xs bg-state-success/10 text-state-success px-2 py-0.5 rounded-lg">Активен</span>
        ) : (
          <span className="text-xs bg-state-error/10 text-state-error px-2 py-0.5 rounded-lg">Деактивирован</span>
        )}
      </div>

      <DateRangePicker {...range} />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <KPICard title="Записей" value={data.totalBookings} delta={data.deltaBookings} />
        <KPICard
          title="Completion"
          value={data.completionRate != null ? `${data.completionRate.toFixed(0)}%` : 'Мало данных'}
        />
        <KPICard title="Рейтинг" value={data.avgRating != null ? data.avgRating.toFixed(1) : '—'} />
        {/* Booking-derived realized revenue — always shown, real numbers offline. */}
        <MoneyKPICard title="Выручка (броней)" kopecks={data.masterRevenueGrossKopecks ?? 0} />
        {showCommissionUi() && <MoneyKPICard title="GMV (платежи)" kopecks={data.gmvKopecks} />}
      </div>

      <AnalyticsCard title="Выплаты и будущая выручка">
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          <MoneyKPICard title="Будущая выручка" kopecks={data.bookedPipelineKopecks ?? 0} />
          <MoneyKPICard title="Выплачено" kopecks={data.masterPaidOutKopecks ?? 0} />
          <MoneyKPICard title="Не выплачено" kopecks={data.masterPendingPayoutKopecks ?? 0} />
        </div>
      </AnalyticsCard>

      <AnalyticsCard title="Разбивка бронирований">
        <div className="grid grid-cols-3 lg:grid-cols-6 gap-2 text-sm">
          <div><span className="text-text-muted">Ожидание:</span> {data.pendingBookings}</div>
          <div><span className="text-text-muted">Подтв.:</span> {data.confirmedBookings}</div>
          <div><span className="text-text-muted">Заверш.:</span> {data.completedBookings}</div>
          <div><span className="text-text-muted">Отмена клиент:</span> {data.cancelledByClient}</div>
          <div><span className="text-text-muted">Отмена мастер:</span> {data.cancelledByMaster}</div>
          <div><span className="text-text-muted">Неявка:</span> {data.noShowBookings}</div>
        </div>
      </AnalyticsCard>

      <AnalyticsCard title="Записи по дням">
        <AnalyticsLineChart
          data={data.bookingTimeline}
          xKey="date"
          lines={[{ dataKey: 'value', color: chartColor.brand, name: 'Записи' }]}
        />
      </AnalyticsCard>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <KPICard title="Уникальных клиентов" value={data.uniqueClients} />
        <KPICard title="Отзывов" value={data.reviewCount} />
        <KPICard
          title="Avg ответ"
          value={data.avgResponseMinutes != null ? `${data.avgResponseMinutes.toFixed(0)} мин` : '—'}
        />
      </div>

      <MasterCapacitySections masterId={id} from={range.from} to={range.to} />

      <MasterActivitySections masterId={id} />
    </div>
  )
}
