'use client'

import { useClientStats } from '@/hooks/useClientStats'
import { Skeleton } from '@/components/ui/skeleton'
import { useRequireAuth } from '@/hooks/useRequireAuth'

export default function ProfileStatsPage() {
  useRequireAuth()
  const { data, isLoading } = useClientStats()

  if (isLoading) return <Skeleton className="mx-auto mt-6 h-64 max-w-lg rounded-2xl" />
  if (!data) return <p className="p-6 text-muted-foreground">Нет данных</p>

  const cards = [
    { label: 'Визиты', value: data.totalBookings },
    { label: 'Завершено', value: data.completedBookings },
    { label: 'Потрачено', value: `${Math.round(data.totalSpentKopecks / 100)} \u20BD` },
    { label: 'Мастеров', value: data.uniqueMasters },
    { label: 'Отзывов', value: data.reviewsWritten },
    { label: 'Избранное', value: data.favoriteCount },
    { label: 'Дней с нами', value: data.memberSinceDays },
    { label: 'Любимая услуга', value: data.topServiceName ?? '\u2014' },
  ]

  return (
    <div className="mx-auto max-w-lg space-y-6 px-4 pt-4">
      <h1 className="text-2xl font-bold">Моя статистика</h1>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border bg-card p-4">
            <div className="text-sm text-muted-foreground">{c.label}</div>
            <div className="mt-1 text-2xl font-semibold">{c.value}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
