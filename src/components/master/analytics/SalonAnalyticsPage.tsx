'use client'

// F101: migrated to `next/image` (prod hosts in next.config.ts remotePatterns).

import { useState, useMemo } from 'react'
import Image from 'next/image'
import { useSalonAnalyticsPage } from '@/hooks/useSalonAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'
import { KPICard } from '@/components/admin/analytics/KPICard'
import { AnalyticsLineChart } from '@/components/admin/analytics/AnalyticsLineChart'
import { AnalyticsBarChart } from '@/components/admin/analytics/AnalyticsBarChart'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { Section } from '@/components/master/MasterForm'
import { Card } from '@/components/ui/card'

import { EmptyState } from '@/components/shared/EmptyState'
import { CalendarDays, TrendingUp, Users, Star, CheckCircle, UserX, Repeat, BarChart3, ChevronDown, AlertTriangle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useRouter } from 'next/navigation'
import { showCommissionUi } from '@/lib/payment-visibility'
import { formatKopecks } from '@/lib/format'

const WORKLOAD_META = {
  UNDERUTILIZED: { label: 'Низкая', className: 'bg-state-warning/10 text-state-warning' },
  BALANCED: { label: 'Норма', className: 'bg-state-success/10 text-state-success' },
  HIGH_LOAD: { label: 'Высокая', className: 'bg-state-error/10 text-state-error' },
} as const

export function SalonAnalyticsPage() {
  const range = useDateRange('30d')
  const { stats, services, peakTimes, clientMix, occupancy, isLoading, isError } = useSalonAnalyticsPage(range.from, range.to)
  const router = useRouter()
  const [detailsOpen, setDetailsOpen] = useState(false)

  // Insight labels
  const topService = useMemo(() => services.data?.services?.[0]?.name ?? null, [services.data])
  const peakDay = useMemo(() => peakTimes.data?.peakDays?.[0]?.day ?? null, [peakTimes.data])
  const DAY_NAMES: Record<string, string> = { SUN: 'Вс', MON: 'Пн', TUE: 'Вт', WED: 'Ср', THU: 'Чт', FRI: 'Пт', SAT: 'Сб' }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-40 rounded-lg motion-shimmer" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-24 rounded-2xl motion-shimmer" />)}
        </div>
        <div className="h-64 rounded-2xl motion-shimmer" />
      </div>
    )
  }

  // Шапка остаётся на экране и при ошибке, и при пустоте: DateRangePicker —
  // единственный способ сменить период, убирать его вместе с телом нельзя.
  const header = (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
      <h1 className="font-display text-2xl font-semibold text-foreground">Аналитика салона</h1>
      <DateRangePicker {...range} />
    </div>
  )

  // Фаза 4 — обе заглушки были голыми `<p className="py-12 text-center">` мимо
  // системы: страничная пустота обязана быть EmptyState с настоящим выходом.
  if (isError) {
    return (
      <div className="space-y-6">
        {header}
        <EmptyState
          data-testid="salon-analytics-error"
          size="default"
          icon={<AlertTriangle size={20} className="text-state-error" />}
          title="Не удалось загрузить аналитику"
          description="Данные не пришли — это сбой связи, а не отсутствие записей. Записи салона на месте."
          primaryAction={{ label: 'Повторить', onClick: () => { void stats.refetch() } }}
          secondaryAction={{ label: 'Открыть записи', href: '/master/bookings' }}
        />
      </div>
    )
  }

  const d = stats.data
  if (!d) {
    return (
      <div className="space-y-6">
        {header}
        <EmptyState
          data-testid="salon-analytics-empty"
          size="default"
          icon={<BarChart3 size={20} className="text-text-muted" />}
          title="Нет данных за период"
          description="Аналитика считается по записям салона. Заведите запись в календаре — или выберите другой период выше."
          primaryAction={{ label: 'Открыть календарь', href: '/master/calendar' }}
        />
      </div>
    )
  }

  return (
    <div className="space-y-6" data-testid="salon-analytics-page">
      {/* ═══ BLOCK 1: SUMMARY ═══ */}
      <div>
        {header}

        {d && (
          <>
            {(() => {
              // Filtered-array KPI row — Commission card hidden in Offline
              // Settlement Mode; grid always renders grid-cols-4 (visible count
              // is 7 or 8, both fit cleanly on a 4-column grid row).
              type KpiDef = { id: string; el: React.ReactNode; visible: boolean }
              const kpis: KpiDef[] = [
                { id: 'bookings',  visible: true,              el: <KPICard title="Записей"   value={d.totalBookings}                                                                     icon={<CalendarDays size={16} />} delta={d.deltaBookingsPercent} /> },
                { id: 'gmv',       visible: true,              el: <KPICard title="Выручка"   value={formatKopecks(d.gmvKopecks)}                                                          icon={<TrendingUp  size={16} />} delta={d.deltaGmvPercent} /> },
                { id: 'completed', visible: true,              el: <KPICard title="Завершено" value={`${d.completedBookings}${d.completionRate != null ? ` (${Math.round(d.completionRate)}%)` : ''}`} icon={<CheckCircle size={16} />} /> },
                { id: 'rating',    visible: true,              el: <KPICard title="Рейтинг"   value={d.avgRating?.toFixed(1) ?? '—'}                                                       icon={<Star        size={16} />} /> },
                { id: 'clients',   visible: true,              el: <KPICard title="Клиенты"   value={d.uniqueClients}                                                                     icon={<Users       size={16} />} /> },
                { id: 'masters',   visible: true,              el: <KPICard title="Мастера"   value={d.activeMasterCount}                                                                 icon={<Users       size={16} />} /> },
                { id: 'noshow',    visible: true,              el: <KPICard title="Неявки"    value={d.noShowCount}                                                                       icon={<UserX       size={16} />} /> },
                { id: 'fee',       visible: showCommissionUi(), el: <KPICard title="Комиссия" value={formatKopecks(d.platformFeeKopecks)}                                   icon={<TrendingUp  size={16} />} /> },
              ]
              const visible = kpis.filter(k => k.visible)
              return (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="analytics-kpis">
                  {visible.map(k => <div key={k.id}>{k.el}</div>)}
                </div>
              )
            })()}

            {/* Insight labels */}
            <div className="flex flex-wrap gap-2 mt-3">
              {topService && (
                <span className="inline-flex items-center gap-1 rounded-full bg-accent/10 px-2.5 py-1 text-xs font-semibold text-accent">
                  Топ-услуга: {topService}
                </span>
              )}
              {peakDay && (
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                  Пиковый день: {DAY_NAMES[peakDay] ?? peakDay}
                </span>
              )}
              {clientMix.data && clientMix.data.repeatRate != null && (
                <span className="inline-flex items-center gap-1 rounded-full bg-state-success/10 px-2.5 py-1 text-xs font-semibold text-state-success">
                  <Repeat size={10} /> Повторные: {Math.round(clientMix.data.repeatRate)}%
                </span>
              )}
            </div>
          </>
        )}
      </div>

      {/* ═══ BLOCK 2: REVENUE + DEMAND ═══ */}
      {d && (
        <Section title="Выручка и спрос">
          <div className="grid gap-4 lg:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-foreground/50 mb-2">Динамика записей</p>
              <AnalyticsLineChart
                data={d.bookingTimeline.map(p => ({ date: p.date, bookings: p.value }))}
                xKey="date"
                lines={[{ dataKey: 'bookings', color: 'var(--q-primary)', name: 'Записей' }]}
                height={200}
              />
            </div>
            <div>
              <p className="text-xs font-medium text-foreground/50 mb-2">Динамика выручки</p>
              <AnalyticsLineChart
                data={d.revenueTimeline.map(p => ({ date: p.date, revenue: p.value / 100 }))}
                xKey="date"
                lines={[{ dataKey: 'revenue', color: 'var(--q-primary)', name: '₽' }]}
                height={200}
              />
            </div>
          </div>

          {peakTimes.data && (
            <div className="grid gap-4 lg:grid-cols-2 mt-4">
              <div>
                <p className="text-xs font-medium text-foreground/50 mb-2">Пиковые часы</p>
                <AnalyticsBarChart
                  data={peakTimes.data.peakHours.map(h => ({ hour: `${h.hour}:00`, count: h.count }))}
                  xKey="hour"
                  bars={[{ dataKey: 'count', color: 'var(--q-primary)' }]}
                  height={200}
                />
              </div>
              <div>
                <p className="text-xs font-medium text-foreground/50 mb-2">Пиковые дни</p>
                <AnalyticsBarChart
                  data={peakTimes.data.peakDays.map(pd => ({ day: DAY_NAMES[pd.day] ?? pd.day, count: pd.count }))}
                  xKey="day"
                  bars={[{ dataKey: 'count', color: 'var(--q-primary)' }]}
                  height={200}
                />
              </div>
            </div>
          )}
        </Section>
      )}

      {/* ═══ BLOCK 3: TEAM PERFORMANCE ═══ */}
      {d && d.masters.length > 0 && (
        <Section title="Команда">
          <div className="space-y-2">
            {d.masters.map(m => {
              const occ = occupancy.data?.masters.find(o => o.salonMasterId === m.salonMasterId)
              return (
                <Card
                  key={m.salonMasterId}
                  variant="flat"
                  padding="none"
                  className="flex-row items-center gap-3 rounded-xl p-3 cursor-pointer hover:bg-surface-tinted/30 transition-colors"
                  role="button"
                  tabIndex={0}
                  onClick={() => router.push(`/master/salon/${m.salonMasterId}`)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      // Space scrolls the page on a non-button element.
                      e.preventDefault()
                      router.push(`/master/salon/${m.salonMasterId}`)
                    }
                  }}
                >
                  {m.avatarUrl ? (
                    <Image src={m.avatarUrl} alt="" width={32} height={32} className="h-8 w-8 rounded-full object-cover" />
                  ) : (
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-tinted text-xs font-semibold text-foreground/50">
                      {m.displayName.charAt(0)}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{m.displayName}</p>
                    <div className="flex items-center gap-2 text-xs text-foreground/50">
                      <span>{m.totalBookings} записей</span>
                      <span>{formatKopecks(m.gmvKopecks)}</span>
                      {m.avgRating != null && <span>{m.avgRating.toFixed(1)} ★</span>}
                    </div>
                  </div>
                  {occ && (
                    <span className={cn(
                      'shrink-0 rounded-full px-2 py-0.5 text-2xs font-medium',
                      WORKLOAD_META[occ.workloadState]?.className ?? '',
                    )}>
                      {occ.occupancyPercent != null ? `${Math.round(occ.occupancyPercent)}%` : '—'}
                    </span>
                  )}
                </Card>
              )
            })}
          </div>
        </Section>
      )}

      {/* ═══ BLOCK 4: CAPACITY + WORKLOAD ═══ */}
      {occupancy.data && (
        <Section title="Загрузка">
          <div className="flex items-center gap-4 mb-4">
            <div className="text-center">
              <p className="font-display text-3xl font-bold text-foreground">
                {occupancy.data.salonOccupancyPercent != null ? `${Math.round(occupancy.data.salonOccupancyPercent)}%` : '—'}
              </p>
              <p className="text-xs text-foreground/50">загрузка салона</p>
            </div>
            <BarChart3 size={24} className="text-foreground/20" />
          </div>

          <div className="space-y-1.5">
            {occupancy.data.masters.map(m => (
              <div key={m.salonMasterId} className="flex items-center gap-2">
                <p className="w-24 text-xs text-foreground/60 truncate">{m.displayName}</p>
                <div className="flex-1 h-4 rounded-full bg-surface-tinted overflow-hidden">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all',
                      m.workloadState === 'UNDERUTILIZED' && 'bg-state-warning',
                      m.workloadState === 'BALANCED' && 'bg-state-success',
                      m.workloadState === 'HIGH_LOAD' && 'bg-state-error',
                    )}
                    style={{ width: `${Math.min(m.occupancyPercent ?? 0, 100)}%` }}
                  />
                </div>
                <span className={cn(
                  'shrink-0 w-16 text-right rounded-full px-1.5 py-0.5 text-2xs font-medium',
                  WORKLOAD_META[m.workloadState]?.className ?? '',
                )}>
                  {WORKLOAD_META[m.workloadState]?.label ?? '—'}
                </span>
              </div>
            ))}
          </div>

          {/* Actionable signals */}
          {occupancy.data.masters.some(m => m.workloadState === 'UNDERUTILIZED') && (
            <p className="mt-3 text-xs text-state-warning">
              Низкая загрузка: {occupancy.data.masters.filter(m => m.workloadState === 'UNDERUTILIZED').map(m => m.displayName).join(', ')}
            </p>
          )}
          {occupancy.data.masters.some(m => m.workloadState === 'HIGH_LOAD') && (
            <p className="mt-1 text-xs text-state-error">
              Перегрузка: {occupancy.data.masters.filter(m => m.workloadState === 'HIGH_LOAD').map(m => m.displayName).join(', ')}
            </p>
          )}
        </Section>
      )}

      {/* ═══ BLOCK 5: CLIENTS + SERVICES (collapsed) ═══ */}
      <Card variant="flat" padding="none" className="overflow-hidden">
        <button
          onClick={() => setDetailsOpen(o => !o)}
          className="flex w-full items-center justify-between p-4 text-left hover:bg-surface-tinted/30 transition-colors"
        >
          <p className="font-display text-base font-semibold text-foreground">Клиенты и услуги</p>
          <ChevronDown size={16} className={cn('text-foreground/40 transition-transform', detailsOpen && 'rotate-180')} />
        </button>

        {detailsOpen && (
          <div className="border-t border-border-rest p-4 space-y-6">
            {/* Client mix */}
            {clientMix.data && clientMix.data.totalClients > 0 && (
              <div>
                <p className="text-sm font-medium text-foreground mb-2">Состав клиентов</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <MixCard label="Новые" value={clientMix.data.newClients} total={clientMix.data.totalClients} color="bg-blue-500" />
                  <MixCard label="Возвращаются" value={clientMix.data.returningClients} total={clientMix.data.totalClients} color="bg-violet-500" />
                  <MixCard label="Постоянные" value={clientMix.data.loyalClients} total={clientMix.data.totalClients} color="bg-emerald-500" />
                  <MixCard label="Давно не были" value={clientMix.data.lapsedClients} total={clientMix.data.totalClients} color="bg-foreground/30" />
                </div>
              </div>
            )}

            {clientMix.data && clientMix.data.totalClients === 0 && (
              // `inline` — это заглушка значения внутри карточки, а не экран:
              // окружающая секция уже владеет контролами, честного следующего
              // шага здесь нет.
              <EmptyState
                size="inline"
                data-testid="salon-client-mix-empty"
                title="Лояльность клиентов — мало данных для анализа"
              />
            )}

            {/* Service breakdown */}
            {services.data && services.data.services.length > 0 && (
              <div>
                <p className="text-sm font-medium text-foreground mb-2">Услуги</p>
                {/* M5 — same split as the individual breakdown: table from `md` up, cards below. */}
                <div data-testid="salon-service-breakdown-table" className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border-rest text-foreground/50">
                        <th className="pb-2 pr-3">Услуга</th>
                        <th className="pb-2 pr-3 text-right">Записи</th>
                        <th className="pb-2 pr-3 text-right">Выручка</th>
                        <th className="pb-2 pr-3 text-right">Заверш.</th>
                        <th className="pb-2 text-right">Рейтинг</th>
                      </tr>
                    </thead>
                    <tbody>
                      {services.data.services.map(s => (
                        <tr key={s.serviceId} className="border-b border-border-rest last:border-0">
                          <td className="py-2 pr-3 text-foreground font-medium">{s.name}</td>
                          <td className="py-2 pr-3 text-right text-foreground/60">{s.bookings}</td>
                          <td className="py-2 pr-3 text-right text-foreground/60">{formatKopecks(s.revenueKopecks)}</td>
                          <td className="py-2 pr-3 text-right text-foreground/60">{s.completionRate != null ? `${Math.round(s.completionRate)}%` : '—'}</td>
                          <td className="py-2 text-right text-foreground/60">{s.avgRating?.toFixed(1) ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div data-testid="salon-service-breakdown-cards" className="md:hidden space-y-2">
                  {services.data.services.map(s => (
                    // The old mobile card dropped «Записи» and «Рейтинг» outright — a card
                    // stack replaces a table only if it carries the same columns.
                    <Card
                      key={s.serviceId}
                      variant="flat"
                      padding="sm"
                      data-testid={`salon-service-breakdown-card-${s.serviceId}`}
                    >
                      <p className="text-xs font-medium text-foreground truncate">{s.name}</p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-foreground/60">
                        <span>{s.bookings} записей</span>
                        <span className="font-medium text-foreground">{formatKopecks(s.revenueKopecks)}</span>
                        <span>{s.completionRate != null ? `${Math.round(s.completionRate)}%` : '—'}</span>
                        <span>★ {s.avgRating?.toFixed(1) ?? '—'}</span>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {/* Fee breakdown — hidden in Offline Settlement Mode. */}
            {d && showCommissionUi() && (
              <div>
                <p className="text-sm font-medium text-foreground mb-2">Финансы</p>
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-surface-tinted p-3 text-center">
                    <p className="text-xs text-foreground/50">GMV</p>
                    <p className="text-sm font-semibold text-foreground">{formatKopecks(d.gmvKopecks)}</p>
                  </div>
                  <div className="rounded-xl bg-surface-tinted p-3 text-center">
                    <p className="text-xs text-foreground/50">Комиссия</p>
                    <p className="text-sm font-semibold text-foreground/50">{formatKopecks(d.platformFeeKopecks)}</p>
                  </div>
                  <div className="rounded-xl bg-surface-tinted p-3 text-center">
                    <p className="text-xs text-foreground/50">К выплате</p>
                    <p className="text-sm font-semibold text-accent">{formatKopecks(d.gmvKopecks - d.platformFeeKopecks)}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  )
}

function MixCard({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  const pct = total > 0 ? Math.round(value / total * 100) : 0
  return (
    <Card variant="flat" padding="none" className="rounded-xl p-3">
      <div className="flex items-center gap-1.5 mb-1">
        <div className={cn('h-2 w-2 rounded-full', color)} />
        <p className="text-xs text-foreground/50">{label}</p>
      </div>
      <p className="text-base font-bold text-foreground">{value}</p>
      <p className="text-2xs text-foreground/40">{pct}%</p>
    </Card>
  )
}
