'use client'

import { useQuery } from '@tanstack/react-query'
import { adminApi } from '@/lib/admin-api'
import { useAnalyticsHealth } from '@/hooks/admin/useAnalytics'
import { Skeleton } from '@/components/ui/skeleton'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { DataSurface } from '@/components/shared/DataSurface'
import { MobileDataCard } from '@/components/shared/MobileDataCard'
import { PageHeader } from '@/components/layout/PageHeader'
import { Users, Briefcase, CalendarDays, Clock, Calendar } from 'lucide-react'
import { cn } from '@/lib/utils'

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Ожидает', CONFIRMED: 'Подтверждена', COMPLETED: 'Завершена',
  CANCELLED: 'Отменена', NO_SHOW: 'Неявка',
}
const STATUS_COLORS: Record<string, string> = {
  PENDING: 'bg-yellow-100 text-yellow-700', CONFIRMED: 'bg-green-100 text-green-700',
  COMPLETED: 'bg-blue-100 text-blue-700', CANCELLED: 'bg-red-100 text-red-700',
  NO_SHOW: 'bg-gray-100 text-gray-700',
}
const STATUS_BADGE_VARIANT: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  PENDING: 'outline', CONFIRMED: 'default', COMPLETED: 'secondary',
  CANCELLED: 'destructive', NO_SHOW: 'outline',
}

function HealthBanner() {
  const { data } = useAnalyticsHealth()
  if (!data) return null

  const statusColors: Record<string, string> = {
    healthy: 'border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-800',
    warning: 'border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800',
    critical: 'border-red-200 bg-red-50 dark:bg-red-950/30 dark:border-red-800',
  }
  const statusDot: Record<string, string> = { healthy: 'bg-emerald-500', warning: 'bg-amber-500', critical: 'bg-red-500' }
  const statusLabel: Record<string, string> = { healthy: 'Все системы работают', warning: 'Есть предупреждения', critical: 'Критические проблемы' }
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
              </span>{' '}{a.name.replaceAll('_', ' ')}: {a.value}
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

  const recentBookings = bookings?.slice(0, 10) ?? []

  return (
    <div className="space-y-6">
      <PageHeader title="Дашборд" />
      <HealthBanner />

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
              {isLoading ? <Skeleton className="h-8 w-16" /> : <p className="text-3xl font-bold">{value ?? '—'}</p>}
            </div>
          ))}
        </div>
      )}

      <div>
        <h2 className="text-lg font-semibold mb-3">Последние записи</h2>
        {bookingsError && !bookings ? (
          <QueryErrorCard onRetry={() => void refetchBookings()} />
        ) : (
          <DataSurface
            items={recentBookings}
            isLoading={bookingsLoading}
            emptyState={<div className="py-8 text-center text-muted-foreground">Записей пока нет</div>}
            density="compact"
            ariaLabel="Последние записи"
            renderCard={(b) => (
              <MobileDataCard
                key={b.id}
                title={b.masterName}
                subtitle={b.serviceTitle}
                status={{ label: STATUS_LABELS[b.status] ?? b.status, variant: STATUS_BADGE_VARIANT[b.status] ?? 'outline' }}
                metadata={[{ icon: Calendar, label: new Date(b.startsAt).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }]}
              />
            )}
            renderTable={() => (
              <div className="rounded-2xl border overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-secondary/50">
                    <tr>
                      {['Мастер', 'Услуга', 'Дата', 'Статус'].map((h) => (
                        <th key={h} className="px-3 py-2 text-left font-medium text-xs text-muted-foreground">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {recentBookings.map((b) => (
                      <tr key={b.id} className="hover:bg-muted/30 transition-colors duration-[--duration-micro]">
                        <td className="px-3 py-2 font-medium text-sm">{b.masterName}</td>
                        <td className="px-3 py-2 text-muted-foreground text-sm">{b.serviceTitle}</td>
                        <td className="px-3 py-2 text-muted-foreground text-sm">
                          {new Date(b.startsAt).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className="px-3 py-2">
                          <span className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[b.status] ?? 'bg-muted text-muted-foreground'}`}>
                            {STATUS_LABELS[b.status] ?? b.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          />
        )}
      </div>
    </div>
  )
}
