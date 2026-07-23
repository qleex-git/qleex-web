'use client'

import { useQuery } from '@tanstack/react-query'
import { adminApi } from '@/lib/admin-api'
import { useAnalyticsHealth } from '@/hooks/admin/useAnalytics'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { DataSurface } from '@/components/shared/DataSurface'
import { EmptyState } from '@/components/shared/EmptyState'
import { MobileDataCard } from '@/components/shared/MobileDataCard'
import { Card } from '@/components/ui/card'
import { PageHeader } from '@/components/layout/PageHeader'
import { Users, Briefcase, CalendarDays, Clock, Calendar } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatDateTimeInTz } from '@/lib/format'

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Ожидает', CONFIRMED: 'Подтверждена', COMPLETED: 'Завершена',
  CANCELLED: 'Отменена', NO_SHOW: 'Неявка',
}
const STATUS_COLORS: Record<string, string> = {
  PENDING: 'bg-surface-gold text-text-gold',
  CONFIRMED: 'bg-state-success/10 text-state-success',
  COMPLETED: 'bg-surface-tinted text-primary',
  CANCELLED: 'bg-state-error/10 text-state-error',
  NO_SHOW: 'bg-surface-tinted text-text-muted',
}
const STATUS_BADGE_VARIANT: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  PENDING: 'outline', CONFIRMED: 'default', COMPLETED: 'secondary',
  CANCELLED: 'destructive', NO_SHOW: 'outline',
}

function HealthBanner() {
  const { data } = useAnalyticsHealth()
  if (!data) return null

  const statusColors: Record<string, string> = {
    healthy: 'border-state-success/30 bg-state-success/5',
    warning: 'border-accent/30 bg-accent/5',
    critical: 'border-state-error/30 bg-state-error/5',
  }
  const statusDot: Record<string, string> = { healthy: 'bg-state-success', warning: 'bg-accent', critical: 'bg-state-error' }
  const statusLabel: Record<string, string> = { healthy: 'Все системы работают', warning: 'Есть предупреждения', critical: 'Критические проблемы' }
  const alerts = data.indicators.filter((i) => i.severity !== 'healthy')

  return (
    <div className={cn('rounded-2xl border p-4', statusColors[data.status] ?? statusColors.healthy)}>
      <div className="flex items-center gap-2 mb-2">
        <div className={cn('h-2.5 w-2.5 rounded-full', statusDot[data.status] ?? statusDot.healthy)} />
        <span className="text-sm font-semibold text-foreground">{statusLabel[data.status] ?? data.status}</span>
      </div>
      {alerts.length > 0 && (
        <div className="space-y-1">
          {alerts.map((a) => (
            <p key={a.name} className="text-xs text-text-muted">
              <span className={a.severity === 'critical' ? 'text-state-error font-medium' : 'text-accent font-medium'}>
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
    queryFn: async () => {
      const r = await adminApi.stats()
      if (!r.data.data) throw new Error('stats: empty response')
      return r.data.data
    },
  })

  const { data: bookings, isLoading: bookingsLoading, isError: bookingsError, refetch: refetchBookings } = useQuery({
    queryKey: ['admin', 'bookings', 0],
    queryFn: () => adminApi.listBookings(0).then((r) => r.data.data ?? []),
  })

  const cards = [
    { label: 'Пользователи', value: stats?.totalUsers, icon: Users, color: 'text-primary' },
    { label: 'Мастера', value: stats?.totalMasters, icon: Briefcase, color: 'text-primary' },
    { label: 'Записей всего', value: stats?.totalBookings, icon: CalendarDays, color: 'text-state-success' },
    { label: 'Ожидают подтверждения', value: stats?.pendingBookings, icon: Clock, color: 'text-accent' },
  ]

  const recentBookings = bookings?.slice(0, 10) ?? []

  return (
    <div className="space-y-6">
      {/* Ambient gradient */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-64 -z-10"
        style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(var(--q-primary-rgb),0.08) 0%, transparent 70%)' }}
      />

      <PageHeader title="Дашборд" />
      <HealthBanner />

      {/* Stats */}
      {statsError && !stats ? (
        <QueryErrorCard onRetry={() => void refetchStats()} />
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {cards.map(({ label, value, icon: Icon, color }) => (
            <Card key={label} variant="flat" padding="md" className="transition-all hover:shadow-[var(--shadow-elevated)]">
              <div className="flex items-center gap-2 mb-3">
                <Icon size={18} className={color} />
                <span className="text-sm text-text-muted">{label}</span>
              </div>
              {isLoading ? (
                <div className="h-8 w-16 rounded-lg motion-shimmer" />
              ) : (
                <p className="font-display text-3xl font-bold text-foreground">{value ?? '—'}</p>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Recent bookings */}
      <div>
        <h2 className="font-display text-xl font-semibold text-foreground mb-4">Последние записи</h2>
        {bookingsError && !bookings ? (
          <QueryErrorCard onRetry={() => void refetchBookings()} />
        ) : (
          <DataSurface
            items={recentBookings}
            isLoading={bookingsLoading}
            emptyState={<EmptyState size="inline" className="py-8" title="Записей пока нет" />}
            density="compact"
            ariaLabel="Последние записи"
            renderCard={(b) => (
              <MobileDataCard
                key={b.id}
                title={b.masterName}
                subtitle={b.serviceTitle}
                status={{ label: STATUS_LABELS[b.status] ?? b.status, variant: STATUS_BADGE_VARIANT[b.status] ?? 'outline' }}
                metadata={[{ icon: Calendar, label: formatDateTimeInTz(b.startsAt, b.master?.timezone) }]}
              />
            )}
            renderTable={() => (
              <div className="rounded-2xl border border-border-rest overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-surface-tinted">
                    <tr>
                      {['Мастер', 'Услуга', 'Дата', 'Статус'].map((h) => (
                        <th key={h} className="px-5 py-3 text-left text-xs font-medium text-text-muted">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-rest">
                    {recentBookings.map((b) => (
                      <tr key={b.id} className="transition-colors hover:bg-surface-tinted/50">
                        <td className="px-5 py-3 font-medium text-foreground">{b.masterName}</td>
                        <td className="px-5 py-3 text-text-muted">{b.serviceTitle}</td>
                        <td className="px-5 py-3 text-text-muted">
                          {formatDateTimeInTz(b.startsAt, b.master?.timezone)}
                        </td>
                        <td className="px-5 py-3">
                          <span className={cn('inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium', STATUS_COLORS[b.status] ?? 'bg-surface-tinted text-text-muted')}>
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
