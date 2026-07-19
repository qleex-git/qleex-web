'use client'

import { useMemo, useState } from 'react'
import { useAuthStore } from '@/stores/auth'
import { useBookings, useConfirmBooking, useArriveBooking, useCompleteBooking, useNoShow } from '@/hooks/useBookings'
import { useToday } from '@/hooks/useToday'
import { cn } from '@/lib/utils'
import { dateKeyInTz } from '@/components/master/calendar/calendar-utils'
import { getBookingStatusMeta, getMasterActions } from '@/features/bookings/statusMeta'
import { BookingCard, BookingCardSkeleton } from '@/components/shared/BookingCard'
import { mastersApi } from '@/lib/api'
import { useQuery } from '@tanstack/react-query'
import { useMasterStats } from '@/hooks/useMasterStats'
import { ProfileSetupCard } from '@/components/master/ProfileSetupCard'
import { ModerationStatusCard } from '@/components/master/ModerationStatusCard'
import { ShareProfileCard } from '@/components/master/ShareProfileCard'
import { ProfileCompleteCelebration } from '@/components/master/ProfileCompleteCelebration'
import { MasterPromoCelebration } from '@/components/master/MasterPromoCelebration'
import { FeePromotionBanner } from '@/components/master/dashboard/FeePromotionBanner'
import { useOnboardingCelebration } from '@/hooks/useOnboardingCelebration'
import { useFeePromoCelebration } from '@/hooks/useFeePromoCelebration'
import { useFeeStatus } from '@/hooks/useFeeStatus'
import Link from 'next/link'
import { CalendarDays, Settings, User, TrendingUp, Star, Download, Loader2, BadgeCheck, Clock, ChevronRight } from 'lucide-react'
import { useEarnings, useEarningsDaily, useExportEarnings } from '@/hooks/useEarnings'
import { showCommissionUi, showPayoutUi } from '@/lib/payment-visibility'
import { PeriodSelector, computePeriod, type Period } from '@/components/master/PeriodSelector'
import { EarningsChart } from '@/components/master/EarningsChart'
import type { Booking } from '@/types/api'
import { StatCard, QuickAction } from './shared'

export function DashboardIndividual() {
  const { user } = useAuthStore()
  const { data: bookings, isLoading } = useBookings()
  const { data: stats } = useMasterStats()
  const { data: myProfile, isFetched: profileFetched } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then(r => r.data.data),
    retry: false,
  })

  const confirm = useConfirmBooking()
  const arrive = useArriveBooking()
  const complete = useCompleteBooking()
  const noShow = useNoShow()

  // Use the SAME completeness source as the card (myProfile, not stats) so the 100%-celebration fires
  // in lock-step with the card hitting 100% — the two figures diverge otherwise.
  const { visible: showCelebration, dismiss: dismissCelebration } = useOnboardingCelebration(
    user?.id, myProfile?.profileCompleteness,
  )

  const { data: feeStatus } = useFeeStatus()
  // useFeePromoCelebration's `visible` is mount-stable — once decided, the only
  // thing that flips it is dismiss(). That guarantee lets the dashboard show
  // either the modal OR the banner without a flash during sibling re-renders.
  const { visible: showPromoCelebration, dismiss: dismissPromoCelebration } = useFeePromoCelebration(
    user?.id, feeStatus?.feePromotionEndsAt,
  )

  const todayDate = useToday()
  // Group by the master's OWN timezone, not the browser's — a device zone that
  // differs from the salon (travel / DST edge) would otherwise bucket a late/early
  // booking on the wrong day. dateKeyInTz falls back to browser-local when the
  // profile hasn't loaded a timezone yet, so same-zone masters are unchanged.
  const tz = myProfile?.timezone
  const today = useMemo(() => (todayDate == null ? null : dateKeyInTz(todayDate, tz)), [todayDate, tz])

  // Active lifecycle statuses the «Сегодня»/«Ближайшие» cards can act on.
  const isActiveStatus = (s: string) => s === 'PENDING' || s === 'CONFIRMED' || s === 'CLIENT_ARRIVED'

  const todayBookings = useMemo(
    () =>
      today == null
        ? []
        : (bookings ?? [])
          .filter(b => dateKeyInTz(new Date(b.startsAt), tz) === today && isActiveStatus(b.status))
          .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()),
    [bookings, today, tz],
  )

  // Future-only bookings (excludes today, which the «Сегодня» card already covers) — the
  // same set the «Ближайшие» section renders. `upcoming` is just this list capped at 5.
  const upcomingAll = useMemo(
    () =>
      today == null
        ? []
        : (bookings ?? [])
          .filter(b => dateKeyInTz(new Date(b.startsAt), tz) !== today && (b.status === 'PENDING' || b.status === 'CONFIRMED'))
          .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()),
    [bookings, today, tz],
  )

  const upcoming = useMemo(() => upcomingAll.slice(0, 5), [upcomingAll])

  // Bookings still awaiting the master's confirmation (status PENDING). Derived
  // from the already-loaded list — the same signal the «Записи» nav badge uses.
  const pendingCount = useMemo(
    () => (bookings ?? []).filter(b => b.status === 'PENDING').length,
    [bookings],
  )

  return (
    <div className="space-y-6">

      {/* Ambient gradient */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-64 -z-10"
        style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(var(--raw-violet-rgb),0.08) 0%, transparent 70%)' }}
      />

      {/* ═══ HEADER ═══ */}
      <div className="flex items-center justify-between">
        <div>
          <h1 data-testid="master-dashboard-heading" className="font-display text-[24px] font-semibold text-foreground sm:text-[28px]">
            Дашборд
          </h1>
          <p suppressHydrationWarning className="mt-0.5 text-[13px] text-foreground/50">
            {todayDate?.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }) ?? '\u00A0'}
          </p>
          {myProfile != null && (
            myProfile.innVerified ? (
              <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-state-success/10 px-2.5 py-1 text-[12px] font-medium text-state-success">
                <BadgeCheck size={13} /> Профиль подтверждён
              </span>
            ) : (
              // No INN-verification UI exists yet — the prior CTA linked to
              // /master/profile, which has no INN flow (dead-end affordance).
              // Hide it until the verification entry point ships; the verified
              // badge above still renders once innVerified flips true.
              null
            )
          )}
        </div>
        <Link
          href="/master/profile"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-border-rest text-text-secondary transition-colors hover:bg-surface-tinted"
          aria-label="Открыть профиль"
        >
          <User size={16} />
        </Link>
      </div>

      {/* ═══ SETUP / GO-LIVE HUB — one merged card (welcome + progress + checklist). ═══
          Shown above earnings/stats so the first screen is action, not zeros. Handles the no-profile
          first-step too; the wrapper gates on isFetched so the shared query is settled here (no flash).
          Self-retires at 100% + go-live-ready. */}
      {showCelebration && <ProfileCompleteCelebration visible onDismiss={dismissCelebration} />}
      {/* Guard on profileFetched so a still-loading query (myProfile === undefined) doesn't flash the
          no-profile "create profile" first-step at an existing master before the query settles. */}
      {!showCelebration && profileFetched && <ProfileSetupCard profile={myProfile ?? null} source="dashboard" />}

      {/* ═══ MODERATION STATUS — timeline + what-you-can-do (non-approved) ═══ */}
      {myProfile && <ModerationStatusCard profile={myProfile} />}

      {/* ═══ FEE PROMO ═══ */}
      {/* The 0%-commission promo only makes sense when payments (and thus a
          commission) actually exist. Gate on showCommissionUi() so it stays
          hidden while payments are off — same flag that hides every other
          commission surface. One-time welcome modal first (very first dashboard
          visit while a promo is active); the persistent banner takes over after. */}
      {showCommissionUi() && (
        <>
          <MasterPromoCelebration
            visible={showPromoCelebration}
            feePromotionEndsAt={feeStatus?.feePromotionEndsAt}
            onDismiss={dismissPromoCelebration}
          />
          {!showPromoCelebration && <FeePromotionBanner status={feeStatus} />}
        </>
      )}

      {/* ═══ PENDING CONFIRMATION — top-of-dashboard action strip, only when there's something to do. ═══
          The real "нужно подтвердить" signal (PENDING bookings), not the notifications-unread count.
          Links to the full bookings list where each PENDING row has a «Подтвердить» action. */}
      {pendingCount > 0 && (
        <Link
          href="/master/bookings"
          data-testid="master-dashboard-pending-strip"
          aria-live="polite"
          className="flex items-center gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4 transition-colors hover:bg-primary/10"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Clock size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold text-foreground">Ждут подтверждения ({pendingCount})</p>
            <p className="text-[13px] text-foreground/50">Подтвердите новые записи</p>
          </div>
          <ChevronRight size={18} className="shrink-0 text-foreground/40" />
        </Link>
      )}

      {/* ═══ TODAY'S BOOKINGS — triage lead: what's happening NOW, right under the pending strip. ═══
          Audit C3: the cockpit must answer «что делать сейчас», not «как дела». Lifted from the
          bottom of the page to the top of the content stack; earnings/stats now sit below. */}
      <section>
        <div className="flex items-center gap-2">
          <h2 className="font-display text-[18px] font-semibold text-foreground">Сегодня</h2>
          {todayBookings.length > 0 && (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
              {todayBookings.length}
            </span>
          )}
        </div>
        {isLoading && <div className="mt-3 space-y-2">{Array.from({ length: 2 }).map((_, i) => <BookingCardSkeleton key={i} />)}</div>}
        {!isLoading && todayBookings.length === 0 && (
          <div className="mt-3 flex flex-col items-center rounded-2xl border border-dashed border-border-rest py-8">
            <CalendarDays size={24} className="mb-2 text-foreground/30" />
            <p className="text-[14px] text-foreground/50">Записей на сегодня нет</p>
          </div>
        )}
        {todayBookings.length > 0 && (
          <div className="mt-3 space-y-2">
            {todayBookings.map(b => (
              <MasterBookingCard
                key={b.id}
                booking={b}
                onConfirm={() => confirm.mutate(b.id)}
                onArrive={() => arrive.mutate(b.id)}
                onComplete={() => complete.mutate(b.id)}
                onNoShow={() => noShow.mutate(b.id)}
                confirming={confirm.isPending && confirm.variables === b.id}
                arriving={arrive.isPending && arrive.variables === b.id}
                completing={complete.isPending && complete.variables === b.id}
                noShowing={noShow.isPending && noShow.variables === b.id}
              />
            ))}
          </div>
        )}
      </section>

      {/* ═══ UPCOMING — near-term work, follows «Сегодня» ═══ */}
      {upcoming.length > 0 && (
        <section>
          <h2 className="font-display text-[18px] font-semibold text-foreground">Ближайшие</h2>
          <div className="mt-3 space-y-2">
            {upcoming.map((b, i) => (
              <BookingCard key={b.id} booking={b} userRole="MASTER" index={i} />
            ))}
          </div>
        </section>
      )}

      {/* ═══ STATS GRID — occupancy snapshot: below the triage lists, above the earnings block ═══ */}
      <div data-testid="master-dashboard-stats" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Сегодня" value={todayBookings.length} sub="записей" icon={<CalendarDays size={16} />} color="text-primary" />
        <StatCard
          label="Предстоящие"
          value={upcomingAll.length}
          sub="всего"
          icon={<CalendarDays size={16} />}
          color="text-accent"
        />
        <StatCard label="Завершено" value={stats?.completedBookings ?? 0} sub={stats ? 'визитов' : '—'} icon={<TrendingUp size={16} />} color="text-state-success" />
        <div className="rounded-2xl border border-border-rest bg-card p-4">
          <div className="flex items-center gap-2">
            <Star size={16} className="text-accent" />
            <p className="text-[13px] font-medium text-foreground/70">Рейтинг</p>
          </div>
          {stats?.averageRating != null ? (
            <>
              <p className="mt-1.5 flex items-center gap-1 font-display text-[26px] font-bold text-foreground">
                {stats.averageRating.toFixed(1)} <Star size={16} className="fill-accent text-accent" />
              </p>
              <p className="text-[13px] text-foreground/50">{stats.reviewCount} отзывов</p>
            </>
          ) : (
            <p className="mt-2 text-[13px] text-foreground/50">Пока нет отзывов</p>
          )}
        </div>
      </div>

      {/* ═══ QUICK ACTIONS ═══ */}
      <div data-testid="master-dashboard-actions" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <QuickAction href="/master/profile" icon={<User size={16} />} label="Мой профиль" />
        <QuickAction href="/master/schedule" icon={<CalendarDays size={16} />} label="Расписание" />
        <QuickAction href="/master/services" icon={<Settings size={16} />} label="Услуги" />
        <QuickAction href="/master/bookings" icon={<CalendarDays size={16} />} label="Все записи" />
      </div>

      {/* ═══ EARNINGS — moved below the fold: «как дела», not «что делать сейчас» (audit C3) ═══ */}
      <EarningsSection />

      {/* ═══ GROWTH — share link lives where masters look daily, not behind settings ═══ */}
      {myProfile?.slug && <ShareProfileCard slug={myProfile.slug} source="dashboard" />}
    </div>
  )
}

/* ── Earnings Section ─────────────────────────────────────────────── */

function EarningsSection() {
  const [period, setPeriod] = useState<Period>(() => computePeriod('month', 0))

  const { from, to } = period
  const { data: earnings, isLoading } = useEarnings(from, to)
  const { data: daily, isLoading: dailyLoading, isError: dailyError } = useEarningsDaily(from, to)
  const { data: feeStatus } = useFeeStatus()
  const exportMutation = useExportEarnings()
  // While the promo is active the «Комиссия» stat is structurally 0₽; relabel
  // it so the master understands they're not paying us right now.
  const promoActive = (feeStatus?.daysRemaining ?? 0) > 0
  const commissionLabel = promoActive ? 'Комиссия (0% промо)' : 'Комиссия'

  const handlePeriodChange = (p: Period) => {
    setPeriod(p)
  }

  return (
    <section className="rounded-2xl border border-border-rest bg-card p-5 space-y-4">
      <div className="flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-tinted text-accent">
          <TrendingUp size={16} />
        </div>
        <h2 className="font-display text-[16px] font-semibold text-foreground">Заработок</h2>
      </div>

      <PeriodSelector value={period} onChange={handlePeriodChange} />

      {(() => {
        // Offline Settlement Mode: commission + payout hidden; master still
        // sees gross earnings + avg check. Filtered-array pattern keeps the
        // grid layout stable (grid-cols-2 when collapsed, grid-cols-4 when full).
        type StatDef = { id: string; label: string; value: number; muted?: boolean; accent?: boolean; visible: boolean }
        const statDefs: StatDef[] = earnings
          ? [
              { id: 'total',      label: 'Общая сумма',  value: earnings.total,          visible: true },
              { id: 'commission', label: commissionLabel, value: earnings.platformFee,    muted: true,  visible: showCommissionUi() },
              { id: 'payout',     label: 'К выплате',    value: earnings.payout,         accent: true, visible: showPayoutUi() },
              { id: 'avg',        label: 'Средний чек',  value: earnings.avgCheckRubles, visible: true },
            ]
          : []
        const visibleStats = statDefs.filter(s => s.visible)
        const skeletonCount = visibleStats.length > 0 ? visibleStats.length : 4
        const gridClass = skeletonCount === 2
          ? 'grid grid-cols-2 gap-3'
          : 'grid grid-cols-2 gap-3 sm:grid-cols-4'

        if (isLoading) {
          return (
            <div className={gridClass}>
              {Array.from({ length: skeletonCount }).map((_, i) => (
                <div key={i} className="h-14 rounded-xl motion-shimmer" />
              ))}
            </div>
          )
        }
        if (!earnings) {
          return <p className="text-[14px] text-foreground/50">Нет данных</p>
        }
        return (
          <div className={gridClass}>
            {visibleStats.map(s => (
              <EarningStat key={s.id} label={s.label} value={s.value} muted={s.muted} accent={s.accent} />
            ))}
          </div>
        )
      })()}

      {earnings && earnings.bookingsCount > 0 && (
        <p className="text-[12px] text-foreground/50">
          {earnings.bookingsCount} {earnings.bookingsCount === 1 ? 'запись' : earnings.bookingsCount < 5 ? 'записи' : 'записей'}
        </p>
      )}

      {dailyLoading ? (
        <div className="h-[200px] rounded-xl motion-shimmer" />
      ) : dailyError ? (
        <p className="py-4 text-center text-[14px] text-foreground/50">Не удалось загрузить график</p>
      ) : daily ? (
        <EarningsChart data={daily} />
      ) : null}

      <button
        onClick={() => exportMutation.mutate({ from, to })}
        disabled={exportMutation.isPending}
        data-testid="earnings-export-btn"
        className="flex w-full items-center justify-center gap-2 rounded-full border border-border-interactive py-2.5 text-[13px] font-medium text-text-secondary transition-colors hover:border-border-focus hover:bg-surface-tinted disabled:opacity-50"
      >
        {exportMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
        {exportMutation.isPending ? 'Экспорт...' : 'Экспорт'}
      </button>
    </section>
  )
}

/* ── Sub-components ───────────────────────────────────────────────── */

function EarningStat({ label, value, muted, accent }: { label: string; value: number; muted?: boolean; accent?: boolean }) {
  return (
    <div className="text-center">
      <p className="text-[13px] font-medium text-foreground/60">{label}</p>
      <p className={cn(
        'mt-0.5 font-display text-[18px] font-bold',
        accent ? 'text-accent' : muted ? 'text-foreground/40' : 'text-foreground',
      )}>
        {value.toLocaleString('ru-RU')} ₽
      </p>
    </div>
  )
}

function MasterBookingCard({
  booking, onConfirm, onArrive, onComplete, onNoShow, confirming, arriving, completing, noShowing,
}: {
  booking: Booking
  onConfirm: () => void; onArrive: () => void; onComplete: () => void; onNoShow: () => void
  confirming: boolean; arriving: boolean; completing: boolean; noShowing: boolean
}) {
  const startTime = new Date(booking.startsAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
  const endTime = new Date(booking.endsAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
  // Single source of truth for label/color + which actions are legal — same
  // registry the bookings list uses, so the lifecycle can never drift per surface.
  const meta = getBookingStatusMeta(booking.status)
  const actions = getMasterActions(booking.status)

  return (
    <div data-testid={`master-booking-${booking.id}`} className="rounded-2xl border border-border-rest bg-card p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p data-testid="master-booking-service" className="font-display text-[15px] font-semibold text-foreground">{booking.serviceTitle}</p>
          <p className="text-[13px] text-text-secondary">{startTime} – {endTime}</p>
        </div>
        <span
          data-testid="master-booking-status"
          className={cn('shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium', meta.colorClass)}
        >
          {meta.shortLabel}
        </span>
      </div>
      {actions.length > 0 && (
        <div className="flex gap-2">
          {actions.includes('confirm') && (
            <button
              data-testid="master-booking-confirm-btn"
              onClick={onConfirm}
              disabled={confirming}
              className="flex-1 rounded-full bg-primary py-2.5 text-[13px] font-bold text-white transition-all hover:bg-primary/90 disabled:opacity-50"
            >
              Подтвердить
            </button>
          )}
          {actions.includes('arrive') && (
            <button
              data-testid="master-booking-arrive-btn"
              onClick={onArrive}
              disabled={arriving}
              className="flex-1 rounded-full bg-primary py-2.5 text-[13px] font-bold text-white transition-all hover:bg-primary/90 disabled:opacity-50"
            >
              Пришёл
            </button>
          )}
          {actions.includes('noShow') && (
            <button
              data-testid="master-booking-noshow-btn"
              onClick={onNoShow}
              disabled={noShowing}
              className="flex-1 rounded-full border border-border-rest py-2.5 text-[13px] font-medium text-text-secondary transition-colors hover:bg-surface-tinted disabled:opacity-50"
            >
              Неявка
            </button>
          )}
          {actions.includes('complete') && (
            <button
              data-testid="master-booking-complete-btn"
              onClick={onComplete}
              disabled={completing}
              className="flex-1 rounded-full bg-foreground py-2.5 text-[13px] font-bold text-background transition-all hover:bg-foreground/90 disabled:opacity-50"
            >
              Завершить
            </button>
          )}
        </div>
      )}
    </div>
  )
}
