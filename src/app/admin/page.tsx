'use client'

import { useQuery } from '@tanstack/react-query'
import { adminApi } from '@/lib/admin-api'
import { useAnalyticsHealth } from '@/hooks/admin/useAnalytics'
import { Skeleton } from '@/components/ui/skeleton'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { Users, Briefcase, CalendarDays, Clock } from 'lucide-react'
import { cn } from '@/lib/utils'

function HealthBanner() {
  const { data } = useAnalyticsHealth()
  if (!data) return null

  const statusColors: Record<string, string> = {
    healthy: 'border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-800',
    warning: 'border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800',
    critical: 'border-red-200 bg-red-50 dark:bg-red-950/30 dark:border-red-800',
  }
  const statusDot: Record<string, string> = {
    healthy: 'bg-emerald-500',
    warning: 'bg-amber-500',
    critical: 'bg-red-500',
  }
  const statusLabel: Record<string, string> = {
    healthy: 'Все системы работают',
    warning: 'Есть предупреждения',
    critical: 'Критические проблемы',
  }

  const alerts = data.indicators.filter((i) => i.severity !== 'healthy')

  return (
    <div className={cn('rounded-2xl border p-4', statusColors[data.status] ?? statusColors.healthy)}>
      <div className="flex items-center gap-2 mb-2">
        <div className={cn('h-2.5 w-2.5 rounded-full', statusDot[data.status] ?? statusDot.healthy)} />
        <span className="text-sm font-semibold">{statusLabel[data.status] ?? data.status}</span>
      </div>
      {alerts.length > 0 && (
        <div className="space-y-1">
          {alerts.map((a) => (
            <p key={a.name} className="text-xs text-muted-foreground">
              <span className={a.severity === 'critical' ? 'text-red-600 font-medium' : 'text-amber-600 font-medium'}>
                {a.severity.toUpperCase()}
              </span>
              {' '}{a.name.replaceAll('_', ' ')}: {a.value}
            </p>
          ))}
        </div>
      )}
    </div>
  )
}

export default function AdminDashboardPage() {
  const { data: stats, isLoading, isError: statsError, refetch: refetchStats } = useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: () => adminApi.stats().then((r) => r.data.data!),
  })

  const { data: bookings, isLoading: bookingsLoading, isError: bookingsError, refetch: refetchBookings } = useQuery({
    queryKey: ['admin', 'bookings', 0],
    queryFn: () => adminApi.listBookings(0).then((r) => r.data.data ?? []),
  })

  const cards = [
    { label: 'Пользователи', value: stats?.totalUsers, icon: Users, color: 'text-violet-500' },
    { label: 'Мастера', value: stats?.totalMasters, icon: Briefcase, color: 'text-blue-500' },
    { label: 'Записей всего', value: stats?.totalBookings, icon: CalendarDays, color: 'text-green-500' },
    { label: 'Ожидают подтверждения', value: stats?.pendingBookings, icon: Clock, color: 'text-orange-500' },
  ]

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Дашборд</h1>

      <HealthBanner />

      {/* Stats */}
      {statsError && !stats ? (
        <QueryErrorCard onRetry={() => void refetchStats()} />
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {cards.map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="rounded-2xl border bg-card p-5">
              <div className="flex items-center gap-2 mb-3">
                <Icon size={18} className={color} />
                <span className="text-sm text-muted-foreground">{label}</span>
              </div>
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <p className="text-3xl font-bold">{value ?? '—'}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Recent bookings */}
      <div>
        <h2 className="text-lg font-semibold mb-3">Последние записи</h2>
        {bookingsError && !bookings ? (
          <QueryErrorCard onRetry={() => void refetchBookings()} />
        ) : (
        <div className="rounded-2xl border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                {['Мастер', 'Услуга', 'Дата', 'Статус'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-medium text-muted-foreground">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {bookingsLoading &&
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 4 }).map((_, j) => (
                      <td key={j} className="px-4 py-3">
                        <Skeleton className="h-4 w-24" />
                      </td>
                    ))}
                  </tr>
                ))}
              {bookings?.slice(0, 10).map((b) => (
                <tr key={b.id} className="hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3 font-medium">{b.masterName}</td>
                  <td className="px-4 py-3 text-muted-foreground">{b.serviceTitle}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {new Date(b.startsAt).toLocaleString('ru-RU', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={b.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        )}
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    PENDING: 'bg-yellow-100 text-yellow-700',
    CONFIRMED: 'bg-green-100 text-green-700',
    COMPLETED: 'bg-blue-100 text-blue-700',
    CANCELLED: 'bg-red-100 text-red-700',
    NO_SHOW: 'bg-gray-100 text-gray-700',
  }
  const labels: Record<string, string> = {
    PENDING: 'Ожидает',
    CONFIRMED: 'Подтверждена',
    COMPLETED: 'Завершена',
    CANCELLED: 'Отменена',
    NO_SHOW: 'Неявка',
  }
  return (
    <span className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-medium ${map[status] ?? 'bg-muted text-muted-foreground'}`}>
      {labels[status] ?? status}
    </span>
  )
}
