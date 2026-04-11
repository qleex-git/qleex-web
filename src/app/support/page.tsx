'use client'

import { useQuery } from '@tanstack/react-query'
import { supportApi } from '@/lib/admin-api'
import { DataSurface } from '@/components/shared/DataSurface'
import { MobileDataCard } from '@/components/shared/MobileDataCard'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { PageHeader } from '@/components/layout/PageHeader'
import { CalendarDays, Users, MessageSquare, Calendar } from 'lucide-react'
import Link from 'next/link'

export default function SupportDashboardPage() {
  const { data: bookings, isLoading, isError, refetch } = useQuery({
    queryKey: ['support', 'bookings', 0],
    queryFn: () => supportApi.listBookings(0).then((r) => r.data.data ?? []),
  })

  if (isError && !bookings) return <QueryErrorCard onRetry={() => void refetch()} />

  const pending = bookings?.filter((b) => b.status === 'PENDING') ?? []
  const confirmed = bookings?.filter((b) => b.status === 'CONFIRMED') ?? []

  return (
    <div className="space-y-6">
      {/* Ambient gradient */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-64 -z-10"
        style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(var(--raw-violet-rgb),0.08) 0%, transparent 70%)' }}
      />

      <PageHeader title="Поддержка — Дашборд" />

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-2xl border border-border-rest bg-white p-5 transition-all hover:shadow-[var(--shadow-elevated)]">
          <div className="flex items-center gap-2 mb-2">
            <CalendarDays size={16} className="text-accent" />
            <span className="text-[13px] text-text-muted">Ожидают подтверждения</span>
          </div>
          {isLoading ? <div className="h-8 w-12 rounded-lg motion-shimmer" /> : <p className="font-display text-[28px] font-bold text-foreground">{pending.length}</p>}
        </div>
        <div className="rounded-2xl border border-border-rest bg-white p-5 transition-all hover:shadow-[var(--shadow-elevated)]">
          <div className="flex items-center gap-2 mb-2">
            <CalendarDays size={16} className="text-state-success" />
            <span className="text-[13px] text-text-muted">Подтверждённых</span>
          </div>
          {isLoading ? <div className="h-8 w-12 rounded-lg motion-shimmer" /> : <p className="font-display text-[28px] font-bold text-foreground">{confirmed.length}</p>}
        </div>
      </div>

      {/* Quick links */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {[
          { href: '/support/bookings', icon: CalendarDays, title: 'Все записи', sub: 'Просмотр и поиск' },
          { href: '/support/users', icon: Users, title: 'Пользователи', sub: 'Поиск по телефону' },
          { href: '/support/tickets', icon: MessageSquare, title: 'Тикеты', sub: 'Обращения пользователей' },
        ].map(({ href, icon: Icon, title, sub }) => (
          <Link key={href} href={href}>
            <div className="flex items-center gap-3.5 rounded-2xl border border-border-rest bg-white p-4 transition-all duration-200 hover:shadow-[var(--shadow-elevated)] cursor-pointer">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-tinted">
                <Icon size={18} className="text-primary" />
              </div>
              <div>
                <p className="text-[14px] font-medium text-foreground">{title}</p>
                <p className="text-[12px] text-text-muted">{sub}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Pending bookings */}
      {pending.length > 0 && (
        <div>
          <h2 className="font-display text-[18px] font-semibold text-foreground mb-4">Требуют внимания</h2>
          <DataSurface
            items={pending.slice(0, 5)}
            density="compact"
            ariaLabel="Ожидающие записи"
            renderCard={(b) => (
              <MobileDataCard
                key={b.id}
                title={b.masterName}
                subtitle={b.serviceTitle}
                metadata={[{ icon: Calendar, label: new Date(b.startsAt).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }]}
              />
            )}
            renderTable={() => (
              <div className="rounded-2xl border border-border-rest overflow-hidden">
                <table className="w-full text-[13px]">
                  <thead className="bg-surface-tinted">
                    <tr>
                      {['Мастер', 'Услуга', 'Дата записи'].map((h) => (
                        <th key={h} className="px-5 py-3 text-left text-[12px] font-medium text-text-muted">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-rest">
                    {pending.slice(0, 5).map((b) => (
                      <tr key={b.id} className="transition-colors hover:bg-surface-tinted/50">
                        <td className="px-5 py-3 font-medium text-foreground">{b.masterName}</td>
                        <td className="px-5 py-3 text-text-muted">{b.serviceTitle}</td>
                        <td className="px-5 py-3 text-text-muted">
                          {new Date(b.startsAt).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          />
        </div>
      )}
    </div>
  )
}
