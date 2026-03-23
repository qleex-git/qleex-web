'use client'

import { useParams } from 'next/navigation'
import { Skeleton } from '@/components/ui/skeleton'
import { KPICard } from '@/components/admin/analytics/KPICard'
import { MoneyKPICard } from '@/components/admin/analytics/MoneyKPICard'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { useAdminMasterDetail } from '@/hooks/admin/useAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'
import Link from 'next/link'
import dynamic from 'next/dynamic'

const AnalyticsLineChart = dynamic(
  () => import('@/components/admin/analytics/AnalyticsLineChart').then((m) => m.AnalyticsLineChart),
  { ssr: false },
)

export default function PerMasterDetailPage() {
  const { id } = useParams<{ id: string }>()
  const range = useDateRange('30d')
  const { data, isLoading, isError, refetch } = useAdminMasterDetail(id, range.from, range.to)

  if (isLoading) return <Skeleton className="h-96 rounded-2xl" />
  if (isError && !data) return <QueryErrorCard onRetry={() => void refetch()} />
  if (!data) return <p className="text-muted-foreground">Нет данных</p>

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/admin/analytics/masters" className="text-sm text-muted-foreground hover:underline">
          ← Мастера
        </Link>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <h2 className="text-xl font-bold">{data.displayName}</h2>
        {data.city && <span className="text-sm text-muted-foreground">{data.city}</span>}
        {data.isActive ? (
          <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-lg">Активен</span>
        ) : (
          <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-lg">Деактивирован</span>
        )}
      </div>

      <DateRangePicker {...range} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KPICard title="Записей" value={data.totalBookings} delta={data.deltaBookings} />
        <KPICard
          title="Completion"
          value={data.completionRate != null ? `${data.completionRate.toFixed(0)}%` : 'Мало данных'}
        />
        <KPICard title="Рейтинг" value={data.avgRating != null ? data.avgRating.toFixed(1) : '—'} />
        <MoneyKPICard title="GMV" kopecks={data.gmvKopecks} />
      </div>

      <div className="rounded-2xl border bg-card p-5">
        <h2 className="text-sm font-semibold mb-2">Разбивка бронирований</h2>
        <div className="grid grid-cols-3 lg:grid-cols-6 gap-2 text-sm">
          <div><span className="text-muted-foreground">Ожидание:</span> {data.pendingBookings}</div>
          <div><span className="text-muted-foreground">Подтв.:</span> {data.confirmedBookings}</div>
          <div><span className="text-muted-foreground">Заверш.:</span> {data.completedBookings}</div>
          <div><span className="text-muted-foreground">Отмена клиент:</span> {data.cancelledByClient}</div>
          <div><span className="text-muted-foreground">Отмена мастер:</span> {data.cancelledByMaster}</div>
          <div><span className="text-muted-foreground">Неявка:</span> {data.noShowBookings}</div>
        </div>
      </div>

      <div className="rounded-2xl border bg-card p-5">
        <h2 className="text-sm font-semibold mb-4">Записи по дням</h2>
        <AnalyticsLineChart
          data={data.bookingTimeline}
          xKey="date"
          lines={[{ dataKey: 'value', color: '#8b5cf6', name: 'Записи' }]}
        />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <KPICard title="Уникальных клиентов" value={data.uniqueClients} />
        <KPICard title="Отзывов" value={data.reviewCount} />
        <KPICard
          title="Avg ответ"
          value={data.avgResponseMinutes != null ? `${data.avgResponseMinutes.toFixed(0)} мин` : '—'}
        />
      </div>
    </div>
  )
}
