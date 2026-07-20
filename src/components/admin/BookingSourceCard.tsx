'use client'

import dynamic from 'next/dynamic'
import { useQuery } from '@tanstack/react-query'
import { analyticsApi } from '@/lib/admin-api'
import { AnalyticsCard } from '@/components/shared/AnalyticsCard'
import { formatKopecks } from '@/lib/format'
import { EmptyState } from '@/components/shared/EmptyState'

const AnalyticsBarChart = dynamic(
  () => import('@/components/admin/analytics/AnalyticsBarChart').then((m) => m.AnalyticsBarChart),
  { ssr: false },
)

const SOURCE_LABEL: Record<string, string> = {
  DIRECT: 'Прямой', SEARCH: 'Поиск', FAVORITE: 'Избранное', REBOOK: 'Повтор', GIFT_CARD: 'Сертификат', RECURRING: 'Регулярный', SALON: 'Салон', SHARED: 'Ссылка мастера',
}

/** Booking channel attribution breakdown (bookings.source). */
export function BookingSourceCard({ from, to }: { from: string; to: string }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['analytics', 'bookings-by-source', from, to],
    queryFn: () => analyticsApi.bookingsBySource(from, to).then((r) => r.data.data!),
  })

  return (
    <AnalyticsCard title="Источники записей">
      {isLoading && <div className="h-40 rounded-xl motion-shimmer" />}
      {isError && <p className="text-sm text-state-error">Не удалось загрузить</p>}
      {data && data.bySource.length === 0 && <EmptyState size="inline" className="py-0" title="Нет данных" />}
      {data && data.bySource.length > 0 && (
        <>
          <AnalyticsBarChart
            data={data.bySource.map((s) => ({ name: SOURCE_LABEL[s.source] ?? s.source, value: s.bookings }))}
            xKey="name"
            bars={[{ dataKey: 'value', color: '#6366f1', name: 'Записей' }]}
          />
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-text-muted">
                  <th className="text-left py-1.5 pr-3 font-medium">Источник</th>
                  <th className="text-right py-1.5 px-2 font-medium">Записей</th>
                  <th className="text-right py-1.5 px-2 font-medium">Завершено</th>
                  <th className="text-right py-1.5 pl-2 font-medium">Выручка</th>
                </tr>
              </thead>
              <tbody>
                {data.bySource.map((s) => (
                  <tr key={s.source} className="border-b last:border-0">
                    <td className="py-1.5 pr-3 font-medium">{SOURCE_LABEL[s.source] ?? s.source}</td>
                    <td className="py-1.5 px-2 text-right">{s.bookings}</td>
                    <td className="py-1.5 px-2 text-right">{s.completed}</td>
                    <td className="py-1.5 pl-2 text-right">{formatKopecks(s.revenueKopecks)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </AnalyticsCard>
  )
}
