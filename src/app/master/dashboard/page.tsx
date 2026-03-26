'use client'

import { useMemo, useState } from 'react'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useAuthStore } from '@/stores/auth'
import { useBookings, useConfirmBooking, useCompleteBooking } from '@/hooks/useBookings'
import { BookingCard, BookingCardSkeleton } from '@/components/shared/BookingCard'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { mastersApi } from '@/lib/api'
import { useQuery } from '@tanstack/react-query'
import { useMasterStats } from '@/hooks/useMasterStats'
import { ProfileCompleteness } from '@/components/master/ProfileCompleteness'
import { ProfileCompleteCelebration } from '@/components/master/ProfileCompleteCelebration'
import { useOnboardingCelebration } from '@/hooks/useOnboardingCelebration'
import Link from 'next/link'
import { CalendarDays, Settings, User, TrendingUp, Star, Download } from 'lucide-react'
import { useEarnings, useEarningsDaily, useExportEarnings } from '@/hooks/useEarnings'
import { PeriodSelector, usePeriodSelector, type PeriodPreset } from '@/components/master/PeriodSelector'
import { EarningsChart } from '@/components/master/EarningsChart'
import type { Booking } from '@/types/api'

export default function MasterDashboardPage() {
  const auth = useRequireAuth()
  const { user } = useAuthStore()
  const { data: bookings, isLoading } = useBookings()
  const { data: stats } = useMasterStats()
  const { data: myProfile } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then(r => r.data.data),
    retry: false,
  })

  const confirm = useConfirmBooking()
  const complete = useCompleteBooking()

  const { visible: showCelebration, dismiss: dismissCelebration } = useOnboardingCelebration(
    user?.id, stats?.profileCompleteness,
  )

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

  if (user?.role !== 'MASTER' && user?.role !== 'ADMIN' && user?.role !== 'SUPER_ADMIN') {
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
          <h1 data-testid="master-dashboard-heading" className="text-xl font-bold">Дашборд</h1>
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
            <Button variant="outline" size="icon" className="rounded-xl" aria-label="Открыть профиль">
              <User size={16} />
            </Button>
          </Link>
        </div>
      </div>

      {/* Profile completeness / celebration */}
      {showCelebration && <ProfileCompleteCelebration visible onDismiss={dismissCelebration} />}
      {!showCelebration && myProfile && stats != null && stats.profileCompleteness < 100 && (
        <ProfileCompleteness completeness={stats.profileCompleteness} profile={myProfile} source="dashboard" />
      )}

      {/* Stats */}
      <div data-testid="master-dashboard-stats" className="grid grid-cols-2 gap-3">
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
        <StatCard
          label="Завершено всего"
          value={stats?.completedBookings ?? 0}
          sub={stats ? 'визитов' : '—'}
          color="text-primary"
        />
        <div className="rounded-2xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Рейтинг</p>
          {stats?.averageRating != null ? (
            <>
              <p className="text-3xl font-bold mt-1 text-primary flex items-center gap-1">
                {stats.averageRating.toFixed(1)} <Star size={18} className="text-amber-500" />
              </p>
              <p className="text-xs text-muted-foreground">{stats.reviewCount} отзывов</p>
            </>
          ) : (
            <>
              <p className="text-sm font-medium mt-2 text-muted-foreground">Пока нет отзывов</p>
            </>
          )}
        </div>
      </div>

      {/* Earnings */}
      <EarningsSection />

      {/* Quick actions */}
      <div data-testid="master-dashboard-actions" className="grid grid-cols-2 gap-2">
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
            {upcoming.map((b, i) => (
              <BookingCard key={b.id} booking={b} role="MASTER" index={i} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function EarningsSection() {
  const { period, onChangePreset } = usePeriodSelector('month')
  const [currentPeriod, setCurrentPeriod] = useState(period)

  const { from, to } = currentPeriod
  const { data: earnings, isLoading } = useEarnings(from, to)
  const { data: daily, isLoading: dailyLoading, isError: dailyError } = useEarningsDaily(from, to)
  const exportMutation = useExportEarnings()

  // Sync period when preset changes
  const handlePeriodChange = (p: typeof period, newPreset: PeriodPreset) => {
    setCurrentPeriod(p)
    onChangePreset(newPreset)
  }

  return (
    <section className="rounded-2xl border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <TrendingUp size={16} />
          </div>
          <h2 className="font-semibold text-sm">Заработок</h2>
        </div>
      </div>

      <PeriodSelector value={currentPeriod} onChange={handlePeriodChange} />

      {isLoading ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 rounded-xl" />
          ))}
        </div>
      ) : earnings ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
          <EarningStat label="Общая сумма" value={earnings.total} />
          <EarningStat label="Комиссия" value={earnings.platformFee} muted />
          <EarningStat label="К выплате" value={earnings.payout} accent />
          <EarningStat label="Средний чек" value={earnings.avgCheckRubles} />
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Нет данных</p>
      )}

      {earnings && earnings.bookingsCount > 0 && (
        <p className="text-xs text-muted-foreground">
          {earnings.bookingsCount} {earnings.bookingsCount === 1 ? 'запись' : earnings.bookingsCount < 5 ? 'записи' : 'записей'}
        </p>
      )}

      {dailyLoading ? (
        <Skeleton className="h-[200px] rounded-xl" />
      ) : dailyError ? (
        <p className="text-sm text-muted-foreground text-center py-4">Не удалось загрузить график</p>
      ) : daily ? (
        <EarningsChart data={daily} />
      ) : null}

      <Button
        variant="outline"
        size="sm"
        className="w-full rounded-xl gap-2"
        onClick={() => exportMutation.mutate({ from, to })}
        disabled={exportMutation.isPending}
        data-testid="earnings-export-btn"
      >
        <Download size={14} />
        {exportMutation.isPending ? 'Экспорт...' : 'Экспорт'}
      </Button>
    </section>
  )
}

function EarningStat({ label, value, muted, accent }: { label: string; value: number; muted?: boolean; accent?: boolean }) {
  return (
    <div className="text-center">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`text-lg font-bold mt-0.5 ${accent ? 'text-primary' : muted ? 'text-muted-foreground' : ''}`}>
        {value.toLocaleString('ru-RU')} &#8381;
      </p>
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
      <div className="rounded-2xl border border-border bg-card px-4 py-3 flex items-center gap-2.5 hover:bg-muted/40 transition-colors duration-[--duration-micro]">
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
    <div data-testid={`master-booking-${booking.id}`} className="rounded-2xl border bg-card p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p data-testid="master-booking-service" className="font-medium">{booking.serviceTitle}</p>
          <p className="text-sm text-muted-foreground">
            {startTime} – {endTime}
          </p>
        </div>
        <Badge
          data-testid="master-booking-status"
          variant={booking.status === 'CONFIRMED' ? 'default' : 'secondary'}
          className="text-xs shrink-0"
        >
          {booking.status === 'CONFIRMED' ? 'Подтверждена' : 'Ожидает'}
        </Badge>
      </div>
      <div className="flex gap-2">
        {booking.status === 'PENDING' && (
          <Button
            data-testid="master-booking-confirm-btn"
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
            data-testid="master-booking-complete-btn"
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
