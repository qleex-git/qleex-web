'use client'

import { useClientStats } from '@/hooks/useClientStats'
import { Skeleton } from '@/components/ui/skeleton'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import Link from 'next/link'
import { BarChart3, CalendarDays, Heart, Star, Clock, Sparkles, Users, Coins } from 'lucide-react'

export default function ProfileStatsPage() {
  useRequireAuth()
  const { data, isLoading } = useClientStats()

  if (isLoading) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 px-5 pt-8 sm:px-8">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
      </div>
    )
  }

  /* ── Empty state — no data yet ── */
  if (!data || (data.totalBookings === 0 && data.memberSinceDays === 0)) {
    return (
      <div className="mx-auto max-w-2xl px-5 pt-8 pb-12 sm:px-8">
        <h1 className="font-display text-2xl font-bold text-foreground">Моя статистика</h1>
        <div className="mt-10 flex flex-col items-center text-center">
          {/* Illustration */}
          <div className="relative mb-6">
            <div className="flex h-24 w-24 items-center justify-center rounded-3xl bg-surface-tinted">
              <BarChart3 size={40} className="text-primary/40" />
            </div>
            <div className="absolute -right-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full bg-accent/10">
              <Sparkles size={16} className="text-accent" />
            </div>
          </div>

          <h2 className="text-lg font-semibold text-foreground">Пока здесь пусто</h2>
          <p className="mx-auto mt-2 max-w-sm text-[14px] leading-relaxed text-text-secondary">
            После первой записи здесь появится ваша статистика — визиты, расходы, любимые мастера и услуги
          </p>

          {/* Preview cards (greyed out) */}
          <div className="mt-8 grid w-full grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { icon: CalendarDays, label: 'Визиты', value: '—' },
              { icon: Coins, label: 'Потрачено', value: '—' },
              { icon: Users, label: 'Мастеров', value: '—' },
              { icon: Star, label: 'Отзывов', value: '—' },
            ].map(c => (
              <div key={c.label} className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border-rest bg-surface-tinted/30 px-4 py-5">
                <c.icon size={20} className="text-text-placeholder" />
                <span className="text-xl font-bold text-text-placeholder">{c.value}</span>
                <span className="text-[12px] text-text-placeholder">{c.label}</span>
              </div>
            ))}
          </div>

          {/* CTA */}
          <Link
            href="/masters"
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-primary px-8 py-3.5 text-sm font-bold text-white shadow-[0_4px_16px_rgba(var(--raw-violet-rgb),0.25)] transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            <Sparkles size={16} />
            Найти мастера
          </Link>
        </div>
      </div>
    )
  }

  /* ── Stats cards ── */
  const cards = [
    { icon: CalendarDays, label: 'Визиты', value: data.totalBookings, color: 'text-primary' },
    { icon: Star, label: 'Завершено', value: data.completedBookings, color: 'text-state-success' },
    { icon: Coins, label: 'Потрачено', value: `${Math.round(data.totalSpentKopecks / 100).toLocaleString('ru-RU')} \u20BD`, color: 'text-accent' },
    { icon: Users, label: 'Мастеров', value: data.uniqueMasters, color: 'text-primary' },
    { icon: Star, label: 'Отзывов', value: data.reviewsWritten, color: 'text-accent' },
    { icon: Heart, label: 'Избранное', value: data.favoriteCount, color: 'text-state-error' },
    { icon: Clock, label: 'Дней с нами', value: data.memberSinceDays, color: 'text-primary' },
    { icon: Sparkles, label: 'Любимая услуга', value: data.topServiceName ?? '\u2014', color: 'text-accent' },
  ]

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-5 pt-8 pb-12 sm:px-8">
      <h1 className="font-display text-2xl font-bold text-foreground">Моя статистика</h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-2xl border border-border-rest bg-card p-4 transition-shadow hover:shadow-sm">
            <div className="flex items-center gap-2">
              <c.icon size={16} className={c.color} />
              <span className="text-[12px] font-medium text-text-muted">{c.label}</span>
            </div>
            <div className="mt-2 text-[22px] font-bold text-foreground leading-tight">
              {c.value}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
