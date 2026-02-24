'use client'

import { useMemo } from 'react'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useAuthStore } from '@/stores/auth'
import { useBookings, useConfirmBooking, useCompleteBooking } from '@/hooks/useBookings'
import { BookingCard, BookingCardSkeleton } from '@/components/shared/BookingCard'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import Link from 'next/link'
import { CalendarDays, Settings, User } from 'lucide-react'
import type { Booking } from '@/types/api'

export default function MasterDashboardPage() {
  const auth = useRequireAuth()
  const { user } = useAuthStore()
  const { data: bookings, isLoading } = useBookings()

  const confirm = useConfirmBooking()
  const complete = useCompleteBooking()

  const today = new Date().toDateString()

  const todayBookings = useMemo(
    () =>
      (bookings ?? [])
        .filter(
          (b) =>
            new Date(b.startsAt).toDateString() === today &&
            (b.status === 'PENDING' || b.status === 'CONFIRMED')
        )
        .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()),
    [bookings, today]
  )

  const upcoming = useMemo(
    () =>
      (bookings ?? [])
        .filter(
          (b) =>
            new Date(b.startsAt).toDateString() !== today &&
            (b.status === 'PENDING' || b.status === 'CONFIRMED')
        )
        .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
        .slice(0, 5),
    [bookings, today]
  )

  if (!auth) return null

  if (user?.role !== 'MASTER' && user?.role !== 'ADMIN') {
    return (
      <div className="mx-auto max-w-lg px-4 pt-8 text-center text-muted-foreground">
        <p>Доступ только для мастеров</p>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-lg px-4 pt-4 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Дашборд</h1>
          <p className="text-sm text-muted-foreground">
            {new Date().toLocaleDateString('ru-RU', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            })}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/master/profile">
            <Button variant="outline" size="icon" className="rounded-xl">
              <User size={16} />
            </Button>
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3">
        <StatCard
          label="Сегодня"
          value={todayBookings.length}
          sub="записей"
          color="text-primary"
        />
        <StatCard
          label="Предстоящие"
          value={(bookings ?? []).filter((b) => b.status === 'PENDING' || b.status === 'CONFIRMED').length}
          sub="всего"
          color="text-primary"
        />
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-2">
        <QuickAction href="/master/profile" icon={<User size={16} />} label="Мой профиль" />
        <QuickAction href="/master/schedule" icon={<CalendarDays size={16} />} label="Расписание" />
        <QuickAction href="/master/services" icon={<Settings size={16} />} label="Услуги" />
        <QuickAction href="/master/bookings" icon={<CalendarDays size={16} />} label="Все записи" />
      </div>

      {/* Today's bookings */}
      <section>
        <h2 className="font-semibold mb-2 flex items-center gap-2">
          Сегодня
          {todayBookings.length > 0 && (
            <Badge className="rounded-lg text-xs">{todayBookings.length}</Badge>
          )}
        </h2>
        {isLoading && Array.from({ length: 2 }).map((_, i) => <BookingCardSkeleton key={i} />)}
        {!isLoading && todayBookings.length === 0 && (
          <p className="text-sm text-muted-foreground py-3">Записей на сегодня нет</p>
        )}
        <div className="space-y-2">
          {todayBookings.map((b) => (
            <MasterBookingCard
              key={b.id}
              booking={b}
              onConfirm={() => confirm.mutate(b.id)}
              onComplete={() => complete.mutate(b.id)}
              confirming={confirm.isPending}
              completing={complete.isPending}
            />
          ))}
        </div>
      </section>

      {/* Upcoming */}
      {upcoming.length > 0 && (
        <section>
          <h2 className="font-semibold mb-2">Ближайшие</h2>
          <div className="space-y-2">
            {upcoming.map((b) => (
              <BookingCard key={b.id} booking={b} role="MASTER" />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function StatCard({
  label,
  value,
  sub,
  color,
}: {
  label: string
  value: number
  sub: string
  color: string
}) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`text-3xl font-bold mt-1 ${color}`}>{value}</p>
      <p className="text-xs text-muted-foreground">{sub}</p>
    </div>
  )
}

function QuickAction({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
  return (
    <Link href={href}>
      <div className="rounded-2xl border bg-card px-4 py-3 flex items-center gap-2.5 hover:bg-muted/40 transition-colors">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
          {icon}
        </div>
        <span className="text-sm font-medium">{label}</span>
      </div>
    </Link>
  )
}

function MasterBookingCard({
  booking,
  onConfirm,
  onComplete,
  confirming,
  completing,
}: {
  booking: Booking
  onConfirm: () => void
  onComplete: () => void
  confirming: boolean
  completing: boolean
}) {
  const startTime = new Date(booking.startsAt).toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  })
  const endTime = new Date(booking.endsAt).toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <div className="rounded-2xl border bg-card p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-medium">{booking.serviceTitle}</p>
          <p className="text-sm text-muted-foreground">
            {startTime} – {endTime}
          </p>
        </div>
        <Badge
          variant={booking.status === 'CONFIRMED' ? 'default' : 'secondary'}
          className="text-xs shrink-0"
        >
          {booking.status === 'CONFIRMED' ? 'Подтверждена' : 'Ожидает'}
        </Badge>
      </div>
      <div className="flex gap-2">
        {booking.status === 'PENDING' && (
          <Button
            size="sm"
            className="flex-1 rounded-xl"
            onClick={onConfirm}
            disabled={confirming}
          >
            Подтвердить
          </Button>
        )}
        {booking.status === 'CONFIRMED' && (
          <Button
            size="sm"
            className="flex-1 rounded-xl"
            onClick={onComplete}
            disabled={completing}
          >
            Завершить
          </Button>
        )}
      </div>
    </div>
  )
}
