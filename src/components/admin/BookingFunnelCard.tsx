'use client'

import { useQuery } from '@tanstack/react-query'
import { analyticsApi } from '@/lib/admin-api'
import { AnalyticsCard } from '@/components/shared/AnalyticsCard'
import { FunnelChart } from '@/components/admin/analytics/FunnelChart'

/** Search→booking funnel from analytics_events (sessions reaching each booking-flow stage). */
export function BookingFunnelCard({ from, to }: { from: string; to: string }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['analytics', 'booking-funnel', from, to],
    queryFn: () => analyticsApi.bookingFunnel(from, to).then((r) => r.data.data!),
  })

  return (
    <AnalyticsCard title="Воронка бронирования (по сессиям)">
      {isLoading && <div className="h-40 rounded-xl motion-shimmer" />}
      {isError && <p className="text-sm text-state-error">Не удалось загрузить</p>}
      {data && data.steps.every((s) => s.count === 0) && (
        <p className="text-sm text-text-muted">Событий пока нет</p>
      )}
      {data && data.steps.some((s) => s.count > 0) && <FunnelChart steps={data.steps} />}
    </AnalyticsCard>
  )
}
