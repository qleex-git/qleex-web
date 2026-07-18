'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useToday } from '@/hooks/useToday'
import { CalendarDays, Settings, Star, TrendingUp, Users, UserX, User } from 'lucide-react'
import { computePeriod, type Period } from '@/components/master/PeriodSelector'
import { PeriodSelector } from '@/components/master/PeriodSelector'
import { EarningsChart } from '@/components/master/EarningsChart'
import { useSalonStats } from '@/hooks/useSalonStats'
import { useSalonMasters } from '@/hooks/useSalonMasters'
import type { RevenueByDay } from '@/types/api'
import { QuickAction, DeltaBadge } from './shared'
import { MasterBreakdownTable } from './MasterBreakdownTable'
import { ModerationBanner } from '@/components/master/ModerationBanner'
import { useQuery } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'

type ChartMode = 'revenue' | 'bookings'

export function DashboardSalon() {
  const [period, setPeriod] = useState<Period>(() => computePeriod('month', 0))
  const [chartMode, setChartMode] = useState<ChartMode>('revenue')

  const { from, to } = period
  const { data: stats, isLoading } = useSalonStats(from, to)
  const { data: salonMasters } = useSalonMasters()
  // Cached from dashboard/page.tsx — surfaces the owner's moderation status.
  const { data: myProfile } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
    staleTime: 30_000,
    retry: false,
  })

  const handlePeriodChange = (p: Period) => {
    setPeriod(p)
  }

  // Map timeline data to EarningsChart format
  const chartData: RevenueByDay[] = useMemo(() => {
    if (!stats) return []
    const timeline = chartMode === 'revenue' ? stats.revenueTimeline : stats.bookingTimeline
    return timeline.map(p => ({
      date: p.date,
      totalRubles: chartMode === 'revenue' ? p.value / 100 : p.value,
      paidBookingsCount: 0,
    }))
  }, [stats, chartMode])

  // Top performers (only if ≥3 masters with data)
  const performers = useMemo(() => {
    if (!stats || stats.masters.length < 3) return null
    const mastersWithBookings = stats.masters.filter(m => m.totalBookings > 0)
    if (mastersWithBookings.length < 2) return null

    const topRevenue = mastersWithBookings.reduce((best, m) =>
      m.gmvKopecks > best.gmvKopecks ? m : best,
    )
    const ratedMasters = mastersWithBookings.filter(m => m.avgRating != null)
    const topRating = ratedMasters.length > 0
      ? ratedMasters.reduce((best, m) => (m.avgRating ?? 0) > (best.avgRating ?? 0) ? m : best)
      : null

    return { topRevenue, topRating }
  }, [stats])

  // Empty states
  const hasNoMasters = !salonMasters || salonMasters.length === 0
  const hasNoBookings = !isLoading && stats != null && stats.totalBookings === 0 && !hasNoMasters

  if (hasNoMasters && !isLoading) {
    return (
      <div className="space-y-6">
        <SalonHeader />
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-border-rest py-12">
          <Users size={32} className="mb-3 text-foreground/20" />
          <p className="text-[15px] font-medium text-foreground/60">Добавьте мастеров в салон</p>
          <p className="mt-1 text-[13px] text-foreground/40">Чтобы видеть статистику, нужен хотя бы один мастер</p>
          <Link
            href="/master/salon"
            className="mt-4 rounded-full bg-primary px-5 py-2.5 text-[13px] font-bold text-white transition-all hover:bg-primary/90"
          >
            Перейти к мастерам
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Ambient gradient */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-64 -z-10"
        style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(var(--raw-violet-rgb),0.08) 0%, transparent 70%)' }}
      />

      <SalonHeader />

      {myProfile && (
        <ModerationBanner
          status={myProfile.moderationStatus}
          reasonCategory={myProfile.moderationReasonCategory}
          reasonNote={myProfile.moderationReasonNote}
        />
      )}

      {/* ═══ SUMMARY STAT CARDS ═══ */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 rounded-2xl motion-shimmer" />
          ))}
        </div>
      ) : stats ? (
        <div data-testid="salon-dashboard-stats" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-border-rest bg-card p-4">
            <div className="flex items-center gap-2">
              <CalendarDays size={16} className="text-primary" />
              <p className="text-[13px] font-medium text-foreground/70">Записей</p>
            </div>
            <p className="mt-1.5 font-display text-[26px] font-bold text-foreground">
              {stats.totalBookings}
              <DeltaBadge value={stats.deltaBookingsPercent} />
            </p>
            <p className="text-[13px] text-foreground/50">за период</p>
          </div>

          <div className="rounded-2xl border border-border-rest bg-card p-4">
            <div className="flex items-center gap-2">
              <TrendingUp size={16} className="text-accent" />
              <p className="text-[13px] font-medium text-foreground/70">Выручка</p>
            </div>
            <p className="mt-1.5 font-display text-[26px] font-bold text-foreground">
              {(stats.gmvKopecks / 100).toLocaleString('ru-RU')} ₽
            </p>
            <p className="text-[13px] text-foreground/50">
              <DeltaBadge value={stats.deltaGmvPercent} />
            </p>
          </div>

          <div className="rounded-2xl border border-border-rest bg-card p-4">
            <div className="flex items-center gap-2">
              <TrendingUp size={16} className="text-state-success" />
              <p className="text-[13px] font-medium text-foreground/70">Завершено</p>
            </div>
            <p className="mt-1.5 font-display text-[26px] font-bold text-foreground">{stats.completedBookings}</p>
            <p className="text-[13px] text-foreground/50">
              {stats.completionRate != null ? `${Math.round(stats.completionRate)}%` : 'мало данных'}
            </p>
          </div>

          <div className="rounded-2xl border border-border-rest bg-card p-4">
            <div className="flex items-center gap-2">
              <Star size={16} className="text-accent" />
              <p className="text-[13px] font-medium text-foreground/70">Рейтинг</p>
            </div>
            {stats.avgRating != null ? (
              <>
                <p className="mt-1.5 flex items-center gap-1 font-display text-[26px] font-bold text-foreground">
                  {stats.avgRating.toFixed(1)} <Star size={16} className="fill-accent text-accent" />
                </p>
                <p className="text-[13px] text-foreground/50">{stats.reviewCount} отзывов</p>
              </>
            ) : (
              <p className="mt-2 text-[13px] text-foreground/50">Пока нет отзывов</p>
            )}
          </div>
        </div>
      ) : null}

      {/* ═══ SALON HEALTH STRIP ═══ */}
      {stats && (
        <div className="flex flex-wrap items-center gap-4 px-1 text-[12px] text-foreground/40" data-testid="salon-health-strip">
          <span className="inline-flex items-center gap-1">
            <Users size={12} /> {stats.activeMasterCount} мастеров
          </span>
          <span className="inline-flex items-center gap-1">
            <User size={12} /> {stats.uniqueClients} клиентов
          </span>
          <span className="inline-flex items-center gap-1">
            <UserX size={12} /> {stats.noShowCount} неявок
          </span>
        </div>
      )}

      {/* ═══ MASTER BREAKDOWN — who's producing now; operational, stays above the earnings chart ═══ */}
      {stats && (
        <section>
          <h2 className="mb-3 font-display text-[18px] font-semibold text-foreground">По мастерам</h2>

          {/* Top performers */}
          {performers && (
            <div className="mb-3 flex flex-wrap gap-2" data-testid="top-performers">
              <span className="inline-flex items-center gap-1 rounded-full bg-accent/10 px-2.5 py-1 text-[11px] font-semibold text-accent">
                <TrendingUp size={11} /> Выручка: {performers.topRevenue.displayName}
              </span>
              {performers.topRating && (
                <span className="inline-flex items-center gap-1 rounded-full bg-accent/10 px-2.5 py-1 text-[11px] font-semibold text-accent">
                  <Star size={11} /> Рейтинг: {performers.topRating.displayName}
                </span>
              )}
            </div>
          )}

          <MasterBreakdownTable rows={stats.masters} />
        </section>
      )}

      {/* ═══ QUICK ACTIONS ═══ */}
      <div data-testid="salon-dashboard-actions" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <QuickAction href="/master/calendar" icon={<CalendarDays size={16} />} label="Календарь" />
        <QuickAction href="/master/salon" icon={<Users size={16} />} label="Мастера" />
        <QuickAction href="/master/services" icon={<Settings size={16} />} label="Услуги" />
        <QuickAction href="/master/bookings" icon={<CalendarDays size={16} />} label="Все записи" />
      </div>

      {/* ═══ CHART SECTION («Динамика» / earnings) — triage re-sequence (audit C3): moved below the
          operational content (health · «По мастерам» · quick actions) so the salon cockpit leads with
          «что происходит», and «как дела» (the earnings chart) sits below the fold. ═══ */}
      {stats && (
        <section className="rounded-2xl border border-border-rest bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-tinted text-accent">
                <TrendingUp size={16} />
              </div>
              <h2 className="font-display text-[16px] font-semibold text-foreground">Динамика</h2>
            </div>
            <div className="flex gap-1" data-testid="chart-mode-toggle">
              <button
                onClick={() => setChartMode('revenue')}
                className={`rounded-full px-3 py-1 text-[12px] font-medium transition-colors ${
                  chartMode === 'revenue' ? 'bg-foreground text-background' : 'text-foreground/50 hover:bg-surface-tinted'
                }`}
              >
                Выручка
              </button>
              <button
                onClick={() => setChartMode('bookings')}
                className={`rounded-full px-3 py-1 text-[12px] font-medium transition-colors ${
                  chartMode === 'bookings' ? 'bg-foreground text-background' : 'text-foreground/50 hover:bg-surface-tinted'
                }`}
              >
                Записи
              </button>
            </div>
          </div>

          <PeriodSelector value={period} onChange={handlePeriodChange} />

          {hasNoBookings ? (
            <div className="flex flex-col items-center py-8">
              <CalendarDays size={24} className="mb-2 text-foreground/20" />
              <p className="text-[14px] text-foreground/50">Нет записей за период</p>
              <div className="mt-3 flex gap-2">
                <Link href="/master/calendar" className="rounded-full border border-border-rest px-3 py-1.5 text-[12px] font-medium text-foreground/60 hover:bg-surface-tinted">
                  Календарь
                </Link>
                <Link href="/master/services" className="rounded-full border border-border-rest px-3 py-1.5 text-[12px] font-medium text-foreground/60 hover:bg-surface-tinted">
                  Услуги
                </Link>
              </div>
            </div>
          ) : (
            <EarningsChart data={chartData} />
          )}
        </section>
      )}
    </div>
  )
}

function SalonHeader() {
  const today = useToday()
  return (
    <div className="flex items-center justify-between">
      <div>
        <h1 data-testid="salon-dashboard-heading" className="font-display text-[24px] font-semibold text-foreground sm:text-[28px]">
          Дашборд салона
        </h1>
        <p suppressHydrationWarning className="mt-0.5 text-[13px] text-foreground/50">
          {today?.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }) ?? '\u00A0'}
        </p>
      </div>
      <Link
        href="/master/salon"
        className="flex h-10 w-10 items-center justify-center rounded-xl border border-border-rest text-text-secondary transition-colors hover:bg-surface-tinted"
        aria-label="Настройки салона"
      >
        <Settings size={16} />
      </Link>
    </div>
  )
}
