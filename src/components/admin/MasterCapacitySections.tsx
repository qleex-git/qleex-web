'use client'

import dynamic from 'next/dynamic'
import { useQuery } from '@tanstack/react-query'
import { analyticsApi } from '@/lib/admin-api'
import { AnalyticsCard } from '@/components/shared/AnalyticsCard'
import { KPICard } from '@/components/admin/analytics/KPICard'
import { formatKopecks } from '@/lib/format'
import { EmptyState } from '@/components/shared/EmptyState'

const pct = (v: number | null | undefined) => (v == null ? '—' : `${v.toFixed(0)}%`)
const mins = (v: number | null | undefined) => (v == null ? '—' : v < 60 ? `${v.toFixed(0)} мин` : `${(v / 60).toFixed(1)} ч`)
const hours = (v: number | null | undefined) => (v == null ? '—' : v < 24 ? `${v.toFixed(0)} ч` : `${(v / 24).toFixed(1)} дн`)

const AnalyticsBarChart = dynamic(
  () => import('@/components/admin/analytics/AnalyticsBarChart').then((m) => m.AnalyticsBarChart),
  { ssr: false },
)

const shimmer = <div className="h-24 rounded-xl motion-shimmer" />

/** Reused master-self ready-metrics (service mix + peak times) surfaced on the admin detail. */
export function MasterCapacitySections({ masterId, from, to }: { masterId: string; from: string; to: string }) {
  const services = useQuery({
    queryKey: ['admin', 'master-services', masterId, from, to],
    queryFn: () => analyticsApi.masterServices(masterId, from, to).then((r) => r.data.data!),
    enabled: !!masterId,
  })

  const peak = useQuery({
    queryKey: ['admin', 'master-peak', masterId, from, to],
    queryFn: () => analyticsApi.masterPeakTimes(masterId, from, to).then((r) => r.data.data!),
    enabled: !!masterId,
  })

  const ops = useQuery({
    queryKey: ['admin', 'master-ops', masterId, from, to],
    queryFn: () => analyticsApi.masterOps(masterId, from, to).then((r) => r.data.data!),
    enabled: !!masterId,
  })

  return (
    <>
      <AnalyticsCard title="Качество работы">
        {ops.isLoading && shimmer}
        {ops.isError && <p className="text-sm text-state-error">Не удалось загрузить</p>}
        {ops.data && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <KPICard title="Completion" value={pct(ops.data.completionRate)} />
            <KPICard title="No-show" value={pct(ops.data.noShowRate)} />
            <KPICard title="Отмены" value={pct(ops.data.cancellationRate)} />
            <KPICard title="Ответ (медиана)" value={mins(ops.data.responseP50Minutes)} />
            <KPICard title="Ответ p75" value={mins(ops.data.responseP75Minutes)} />
            <KPICard title="Lead-time" value={hours(ops.data.leadTimeMedianHours)} />
            <KPICard title="Rebooking" value={pct(ops.data.rebookingRate)} />
          </div>
        )}
      </AnalyticsCard>

      <AnalyticsCard title="Услуги мастера">
        {services.isLoading && shimmer}
        {services.isError && <p className="text-sm text-state-error">Не удалось загрузить услуги</p>}
        {!services.isLoading && !services.isError && (services.data?.services.length ?? 0) === 0 && (
          <EmptyState size="inline" className="py-0" title="Нет данных" />
        )}
        {(services.data?.services.length ?? 0) > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-text-muted">
                  <th className="text-left py-2 pr-3 font-medium">Услуга</th>
                  <th className="text-right py-2 px-2 font-medium">Записей</th>
                  <th className="text-right py-2 px-2 font-medium">Завершено</th>
                  <th className="text-right py-2 pl-2 font-medium">Выручка</th>
                </tr>
              </thead>
              <tbody>
                {(services.data?.services ?? []).map((s) => (
                  <tr key={s.serviceId} className="border-b last:border-0">
                    <td className="py-2 pr-3 font-medium">{s.name}</td>
                    <td className="py-2 px-2 text-right">{s.bookings}</td>
                    <td className="py-2 px-2 text-right">{s.completed}</td>
                    <td className="py-2 pl-2 text-right">{formatKopecks(s.revenueKopecks)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AnalyticsCard>

      <AnalyticsCard title="Пиковые часы">
        {peak.isLoading && shimmer}
        {peak.isError && <p className="text-sm text-state-error">Не удалось загрузить</p>}
        {!peak.isLoading && !peak.isError && (peak.data?.peakHours.length ?? 0) === 0 && (
          <EmptyState size="inline" className="py-0" title="Нет данных" />
        )}
        {(peak.data?.peakHours.length ?? 0) > 0 && (
          <AnalyticsBarChart
            data={(peak.data?.peakHours ?? []).map((h) => ({ name: `${h.hour}:00`, value: h.count }))}
            xKey="name"
            bars={[{ dataKey: 'value', color: '#6366f1', name: 'Записей' }]}
          />
        )}
      </AnalyticsCard>

      {(peak.data?.peakDays.length ?? 0) > 0 && (
        <AnalyticsCard title="Пиковые дни">
          <AnalyticsBarChart
            data={(peak.data?.peakDays ?? []).map((d) => ({ name: d.day, value: d.count }))}
            xKey="name"
            bars={[{ dataKey: 'value', color: '#10b981', name: 'Записей' }]}
          />
        </AnalyticsCard>
      )}
    </>
  )
}
