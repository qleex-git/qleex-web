'use client'

import { useQuery } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { useMasterDashboard, useMasterServiceBreakdown, useMasterPeakTimes, useMasterOccupancy } from '@/hooks/useMasterAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'
import { KPICard } from '@/components/admin/analytics/KPICard'
import { AnalyticsLineChart } from '@/components/admin/analytics/AnalyticsLineChart'
import { AnalyticsBarChart } from '@/components/admin/analytics/AnalyticsBarChart'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { Section } from '@/components/master/MasterForm'
import { Card } from '@/components/ui/card'
import { SalonAnalyticsPage } from '@/components/master/analytics/SalonAnalyticsPage'
import { EmptyState } from '@/components/shared/EmptyState'
import { CalendarDays, TrendingUp, Users, Star, CheckCircle, Repeat, Boxes, Wallet, Gauge, AlertTriangle } from 'lucide-react'
import { isInventoryEnabled } from '@/lib/features'
import { cn } from '@/lib/utils'

export default function MasterAnalyticsPage() {
  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then(r => r.data.data),
    staleTime: 30_000,
    retry: false,
  })

  if (profileLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-40 rounded-lg motion-shimmer" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-24 rounded-2xl motion-shimmer" />)}
        </div>
      </div>
    )
  }

  if (profile?.profileType === 'SALON_OWNER') return <SalonAnalyticsPage />

  return <IndividualAnalyticsPage />
}

function IndividualAnalyticsPage() {
  const range = useDateRange('30d')
  const { data: dashboard, isLoading, isError, refetch } = useMasterDashboard(range.from, range.to)
  const { data: services } = useMasterServiceBreakdown(range.from, range.to)
  const { data: peakTimes } = useMasterPeakTimes(range.from, range.to)
  const { data: occupancy } = useMasterOccupancy(range.from, range.to)

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-40 rounded-lg bg-muted animate-pulse" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {/* Fixed full-row counts (multiples of 4) avoid a settle-time layout jump when
              optional KPIs (occupancy / repeat-rate) resolve independently of inventory. */}
          {Array.from({ length: isInventoryEnabled() ? 12 : 8 }).map((_, i) => <div key={i} className="h-24 rounded-2xl bg-muted animate-pulse" />)}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="h-64 rounded-2xl bg-muted animate-pulse" />
          <div className="h-64 rounded-2xl bg-muted animate-pulse" />
        </div>
      </div>
    )
  }

  // Шапка остаётся на экране во всех трёх исходах: при ошибке и при пустоте
  // DateRangePicker — единственный способ изменить период, и убирать его вместе
  // с телом страницы значит запереть мастера в тупике.
  const header = (
    <div className="flex items-center justify-between">
      <h1 className="font-display text-2xl font-bold text-foreground">Аналитика</h1>
      <DateRangePicker {...range} />
    </div>
  )

  // Отказ сети — НЕ «у вас нет записей». Раньше обе ситуации схлопывались в одну
  // пустоту, и мастер читал сбой загрузки как факт про свой бизнес.
  if (isError) {
    return (
      <div className="space-y-6">
        {header}
        <EmptyState
          data-testid="analytics-error"
          size="default"
          icon={<AlertTriangle size={20} className="text-state-error" />}
          title="Не удалось загрузить аналитику"
          description="Данные не пришли — это сбой связи, а не отсутствие записей. Ваши записи на месте."
          primaryAction={{ label: 'Повторить', onClick: () => { void refetch() } }}
          secondaryAction={{ label: 'Открыть записи', href: '/master/bookings' }}
        />
      </div>
    )
  }

  if (!dashboard) {
    return (
      <div className="space-y-6">
        {header}
        <EmptyState
          data-testid="analytics-empty"
          size="default"
          icon={<TrendingUp size={20} className="text-text-muted" />}
          title="За выбранный период записей не было"
          description="Аналитика считается по записям. Заведите запись в календаре — или выберите другой период выше."
          primaryAction={{ label: 'Открыть календарь', href: '/master/calendar' }}
        />
      </div>
    )
  }

  const revenueRubles = Math.round(dashboard.gmvKopecks / 100)
  // #11 — истинная маржа видна только когда инвентарь включён (иначе COGS=0 и маржа≡выручка).
  const showMargin = isInventoryEnabled()

  return (
    <div className="space-y-6">
      {/* Header */}
      {header}

      {/* ═══ KPI GRID — 2 rows ═══ */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KPICard title="Записи" value={dashboard.totalBookings} delta={dashboard.deltaBookings} icon={<CalendarDays size={16} />} />
        <KPICard title="Завершено" value={dashboard.completedBookings} icon={<CheckCircle size={16} />} />
        <KPICard title="Выручка" value={`${revenueRubles.toLocaleString('ru-RU')} ₽`} delta={dashboard.deltaGmvPercent} icon={<TrendingUp size={16} />} />
        {showMargin && (
          <>
            <KPICard title="Себестоимость" value={`${Math.round(dashboard.materialCostKopecks / 100).toLocaleString('ru-RU')} ₽`} icon={<Boxes size={16} />} />
            <KPICard title="Маржа" value={`${Math.round(dashboard.marginKopecks / 100).toLocaleString('ru-RU')} ₽`} icon={<Wallet size={16} />} />
          </>
        )}
        <KPICard title="Клиентов" value={dashboard.uniqueClients} icon={<Users size={16} />} />
        <KPICard title="Completion" value={dashboard.completionRate != null ? `${Math.round(dashboard.completionRate)}%` : '—'} delta={dashboard.deltaCompletionRate} />
        {occupancy && (
          <KPICard
            title="Загрузка"
            value={occupancy.occupancyPercent != null ? `${Math.round(occupancy.occupancyPercent)}%` : '—'}
            delta={occupancy.deltaOccupancyPoints}
            deltaUnit=" пп"
            icon={<Gauge size={16} />}
          />
        )}
        <KPICard title="Рейтинг" value={dashboard.avgRating != null ? dashboard.avgRating.toFixed(1) : '—'} delta={dashboard.deltaAvgRating} icon={<Star size={16} />} />
        <KPICard title="Отзывов" value={dashboard.reviewCount} />
        {dashboard.lifetimeRepeatClientRate != null && (
          <KPICard title="Возврат клиентов" value={`${Math.round(dashboard.lifetimeRepeatClientRate)}%`} icon={<Repeat size={16} />} />
        )}
      </div>

      {/* ═══ CHARTS — Bookings + Revenue ═══ */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Динамика записей">
          <AnalyticsLineChart
            data={dashboard.bookingTimeline}
            xKey="date"
            lines={[{ dataKey: 'value', color: 'var(--q-primary)', name: 'Записи' }]}
          />
        </Section>
        <Section title="Динамика выручки">
          <AnalyticsLineChart
            data={dashboard.revenueTimeline.map(p => ({ ...p, value: Math.round(p.value / 100) }))}
            xKey="date"
            lines={[{ dataKey: 'value', color: 'var(--q-accent)', name: 'Выручка ₽' }]}
          />
        </Section>
      </div>

      {/* ═══ SERVICE BREAKDOWN — expanded table ═══ */}
      {services && services.services.length > 0 && (
        <Section title="Разбивка по услугам">
          {/* M5 — desktop keeps the full table; below `md` it is a stack of cards, the same
              split the «Записи» screen uses (`master/bookings`). The breakpoint is `md`, not
              `sm`: with margin columns this is a 9-column table, and at 640–900px it still
              overflowed sideways, which is the control-hiding failure M8 is about. */}
          <div data-testid="service-breakdown-table" className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border-rest">
                  <th className="pb-3 text-left text-xs font-semibold text-foreground/50">Услуга</th>
                  <th className="pb-3 text-right text-xs font-semibold text-foreground/50">Записи</th>
                  <th className="pb-3 text-right text-xs font-semibold text-foreground/50">Завершено</th>
                  <th className="pb-3 text-right text-xs font-semibold text-foreground/50">Отменено</th>
                  <th className="pb-3 text-right text-xs font-semibold text-foreground/50">Completion</th>
                  <th className="pb-3 text-right text-xs font-semibold text-foreground/50">Выручка</th>
                  {showMargin && <th className="pb-3 text-right text-xs font-semibold text-foreground/50">Себестоимость</th>}
                  {showMargin && <th className="pb-3 text-right text-xs font-semibold text-foreground/50">Маржа</th>}
                  <th className="pb-3 text-right text-xs font-semibold text-foreground/50">Рейтинг</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-rest">
                {services.services.map(s => (
                  <tr key={s.serviceId} className="transition-colors hover:bg-surface-tinted/50">
                    <td className="py-3 font-medium text-foreground">{s.name}</td>
                    <td className="py-3 text-right text-foreground/70">{s.bookings}</td>
                    <td className="py-3 text-right text-state-success">{s.completed}</td>
                    <td className="py-3 text-right text-state-error">{s.cancelled}</td>
                    <td className="py-3 text-right">
                      {s.completionRate != null ? (
                        <span className={cn(
                          'font-medium',
                          s.completionRate >= 80 ? 'text-state-success' : s.completionRate >= 50 ? 'text-state-warning' : 'text-state-error',
                        )}>
                          {Math.round(s.completionRate)}%
                        </span>
                      ) : '—'}
                    </td>
                    <td className="py-3 text-right font-medium text-foreground">{Math.round(s.revenueKopecks / 100).toLocaleString('ru-RU')} ₽</td>
                    {showMargin && <td className="py-3 text-right text-foreground/70">{Math.round(s.materialCostKopecks / 100).toLocaleString('ru-RU')} ₽</td>}
                    {showMargin && <td className={cn('py-3 text-right font-medium', s.marginKopecks < 0 ? 'text-state-error' : 'text-foreground')}>{Math.round(s.marginKopecks / 100).toLocaleString('ru-RU')} ₽</td>}
                    <td className="py-3 text-right">
                      {s.avgRating != null ? (
                        <span className="flex items-center justify-end gap-1">
                          <Star size={11} className="fill-accent text-accent" />
                          {s.avgRating.toFixed(1)}
                        </span>
                      ) : <span className="text-foreground/30">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile stacked cards — one card per service, carrying every column of the row. */}
          <div data-testid="service-breakdown-cards" className="space-y-2 md:hidden">
            {services.services.map(s => (
              <Card
                key={s.serviceId}
                variant="flat"
                padding="sm"
                data-testid={`service-breakdown-card-${s.serviceId}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{s.name}</p>
                  {s.avgRating != null && (
                    <span className="flex shrink-0 items-center gap-1 text-xs text-foreground/70">
                      <Star size={11} className="fill-accent text-accent" />{s.avgRating.toFixed(1)}
                    </span>
                  )}
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-foreground/60">
                  <span>{s.bookings} записей</span>
                  <span className="text-state-success">{s.completed} заверш.</span>
                  <span className="text-state-error">{s.cancelled} отмен.</span>
                  {s.completionRate != null && (
                    <span className={cn(
                      'font-medium',
                      s.completionRate >= 80 ? 'text-state-success' : s.completionRate >= 50 ? 'text-state-warning' : 'text-state-error',
                    )}>
                      {Math.round(s.completionRate)}%
                    </span>
                  )}
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <span className="font-medium text-foreground">{Math.round(s.revenueKopecks / 100).toLocaleString('ru-RU')} ₽</span>
                  {showMargin && <span className="text-foreground/60">Себест. {Math.round(s.materialCostKopecks / 100).toLocaleString('ru-RU')} ₽</span>}
                  {showMargin && <span className={cn('font-medium', s.marginKopecks < 0 ? 'text-state-error' : 'text-foreground')}>Маржа {Math.round(s.marginKopecks / 100).toLocaleString('ru-RU')} ₽</span>}
                </div>
              </Card>
            ))}
          </div>
        </Section>
      )}

      {/* ═══ PEAK TIMES ═══ */}
      {peakTimes && (
        <div className="grid gap-4 lg:grid-cols-2">
          {peakTimes.peakHours.length > 0 && (
            <Section title="Популярные часы">
              <AnalyticsBarChart
                data={peakTimes.peakHours.map(h => ({ name: `${h.hour}:00`, value: h.count }))}
                xKey="name"
                bars={[{ dataKey: 'value', color: 'var(--q-primary)', name: 'Записи' }]}
              />
            </Section>
          )}
          {peakTimes.peakDays.length > 0 && (
            <Section title="Популярные дни">
              <AnalyticsBarChart
                data={peakTimes.peakDays.map(d => ({ name: d.day, value: d.count }))}
                xKey="name"
                bars={[{ dataKey: 'value', color: 'var(--q-accent)', name: 'Записи' }]}
              />
            </Section>
          )}
        </div>
      )}
    </div>
  )
}
