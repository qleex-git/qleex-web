'use client'

/* eslint-disable @next/next/no-img-element --
 * User-uploaded avatars/portfolio photos served from backend. Migrate to
 * next/image once the backend image hostname is added to next.config.ts
 * remotePatterns (currently only localhost is whitelisted).
 */

import { useState, useMemo } from 'react'
import { useSalonAnalyticsPage } from '@/hooks/useSalonAnalytics'
import { useDateRange } from '@/hooks/admin/useDateRange'
import { KPICard } from '@/components/admin/analytics/KPICard'
import { AnalyticsLineChart } from '@/components/admin/analytics/AnalyticsLineChart'
import { AnalyticsBarChart } from '@/components/admin/analytics/AnalyticsBarChart'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { Section } from '@/components/master/MasterForm'

import { CalendarDays, TrendingUp, Users, Star, CheckCircle, UserX, Repeat, BarChart3, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useRouter } from 'next/navigation'
import { showCommissionUi } from '@/lib/payment-visibility'

const WORKLOAD_META = {
  UNDERUTILIZED: { label: 'Низкая', className: 'bg-amber-50 text-amber-700' },
  BALANCED: { label: 'Норма', className: 'bg-emerald-50 text-emerald-700' },
  HIGH_LOAD: { label: 'Высокая', className: 'bg-red-50 text-red-700' },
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

  if (isError) return <p className="py-12 text-center text-state-error">Ошибка загрузки аналитики. Попробуйте позже.</p>

  const d = stats.data
  if (!d) return <p className="py-12 text-center text-foreground/50">Нет данных за период</p>

  return (
    <div className="space-y-6" data-testid="salon-analytics-page">
      {/* ═══ BLOCK 1: SUMMARY ═══ */}
      <div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
          <h1 className="font-display text-[24px] font-semibold text-foreground">Аналитика салона</h1>
          <DateRangePicker {...range} />
        </div>

        {d && (
          <>
            {(() => {
              // Filtered-array KPI row — Commission card hidden in Offline
              // Settlement Mode; grid always renders grid-cols-4 (visible count
              // is 7 or 8, both fit cleanly on a 4-column grid row).
              type KpiDef = { id: string; el: React.ReactNode; visible: boolean }
              const kpis: KpiDef[] = [
                { id: 'bookings',  visible: true,              el: <KPICard title="Записей"   value={d.totalBookings}                                                                     icon={<CalendarDays size={16} />} delta={d.deltaBookingsPercent} /> },
                { id: 'gmv',       visible: true,              el: <KPICard title="Выручка"   value={`${(d.gmvKopecks / 100).toLocaleString('ru-RU')} ₽`}                                 icon={<TrendingUp  size={16} />} delta={d.deltaGmvPercent} /> },
                { id: 'completed', visible: true,              el: <KPICard title="Завершено" value={`${d.completedBookings}${d.completionRate != null ? ` (${Math.round(d.completionRate)}%)` : ''}`} icon={<CheckCircle size={16} />} /> },
                { id: 'rating',    visible: true,              el: <KPICard title="Рейтинг"   value={d.avgRating?.toFixed(1) ?? '—'}                                                       icon={<Star        size={16} />} /> },
                { id: 'clients',   visible: true,              el: <KPICard title="Клиенты"   value={d.uniqueClients}                                                                     icon={<Users       size={16} />} /> },
                { id: 'masters',   visible: true,              el: <KPICard title="Мастера"   value={d.activeMasterCount}                                                                 icon={<Users       size={16} />} /> },
                { id: 'noshow',    visible: true,              el: <KPICard title="Неявки"    value={d.noShowCount}                                                                       icon={<UserX       size={16} />} /> },
                { id: 'fee',       visible: showCommissionUi(), el: <KPICard title="Комиссия" value={`${(d.platformFeeKopecks / 100).toLocaleString('ru-RU')} ₽`}                          icon={<TrendingUp  size={16} />} /> },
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
                <span className="inline-flex items-center gap-1 rounded-full bg-accent/10 px-2.5 py-1 text-[11px] font-semibold text-accent">
                  Топ-услуга: {topService}
                </span>
              )}
              {peakDay && (
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
                  Пиковый день: {DAY_NAMES[peakDay] ?? peakDay}
                </span>
              )}
              {clientMix.data && clientMix.data.repeatRate != null && (
                <span className="inline-flex items-center gap-1 rounded-full bg-state-success/10 px-2.5 py-1 text-[11px] font-semibold text-state-success">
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
              <p className="text-[12px] font-medium text-foreground/50 mb-2">Динамика записей</p>
              <AnalyticsLineChart
                data={d.bookingTimeline.map(p => ({ date: p.date, bookings: p.value }))}
                xKey="date"
                lines={[{ dataKey: 'bookings', color: 'var(--raw-violet)', name: 'Записей' }]}
                height={200}
              />
            </div>
            <div>
              <p className="text-[12px] font-medium text-foreground/50 mb-2">Динамика выручки</p>
              <AnalyticsLineChart
                data={d.revenueTimeline.map(p => ({ date: p.date, revenue: p.value / 100 }))}
                xKey="date"
                lines={[{ dataKey: 'revenue', color: 'var(--raw-violet)', name: '₽' }]}
                height={200}
              />
            </div>
          </div>

          {peakTimes.data && (
            <div className="grid gap-4 lg:grid-cols-2 mt-4">
              <div>
                <p className="text-[12px] font-medium text-foreground/50 mb-2">Пиковые часы</p>
                <AnalyticsBarChart
                  data={peakTimes.data.peakHours.map(h => ({ hour: `${h.hour}:00`, count: h.count }))}
                  xKey="hour"
                  bars={[{ dataKey: 'count', color: 'var(--raw-violet)' }]}
                  height={200}
                />
              </div>
              <div>
                <p className="text-[12px] font-medium text-foreground/50 mb-2">Пиковые дни</p>
                <AnalyticsBarChart
                  data={peakTimes.data.peakDays.map(pd => ({ day: DAY_NAMES[pd.day] ?? pd.day, count: pd.count }))}
                  xKey="day"
                  bars={[{ dataKey: 'count', color: 'var(--raw-violet)' }]}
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
                // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events
                <div
                  key={m.salonMasterId}
                  className="flex items-center gap-3 rounded-xl border border-border-rest bg-white p-3 cursor-pointer hover:bg-surface-tinted/30 transition-colors"
                  onClick={() => router.push(`/master/salon/${m.salonMasterId}`)}
                >
                  {m.avatarUrl ? (
                    <img src={m.avatarUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
                  ) : (
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-tinted text-[12px] font-semibold text-foreground/50">
                      {m.displayName.charAt(0)}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-medium text-foreground truncate">{m.displayName}</p>
                    <div className="flex items-center gap-2 text-[11px] text-foreground/50">
                      <span>{m.totalBookings} записей</span>
                      <span>{(m.gmvKopecks / 100).toLocaleString('ru-RU')} ₽</span>
                      {m.avgRating != null && <span>{m.avgRating.toFixed(1)} ★</span>}
                    </div>
                  </div>
                  {occ && (
                    <span className={cn(
                      'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium',
                      WORKLOAD_META[occ.workloadState]?.className ?? '',
                    )}>
                      {occ.occupancyPercent != null ? `${Math.round(occ.occupancyPercent)}%` : '—'}
                    </span>
                  )}
                </div>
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
              <p className="font-display text-[32px] font-bold text-foreground">
                {occupancy.data.salonOccupancyPercent != null ? `${Math.round(occupancy.data.salonOccupancyPercent)}%` : '—'}
              </p>
              <p className="text-[12px] text-foreground/50">загрузка салона</p>
            </div>
            <BarChart3 size={24} className="text-foreground/20" />
          </div>

          <div className="space-y-1.5">
            {occupancy.data.masters.map(m => (
              <div key={m.salonMasterId} className="flex items-center gap-2">
                <p className="w-24 text-[12px] text-foreground/60 truncate">{m.displayName}</p>
                <div className="flex-1 h-4 rounded-full bg-surface-tinted overflow-hidden">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all',
                      m.workloadState === 'UNDERUTILIZED' && 'bg-amber-400',
                      m.workloadState === 'BALANCED' && 'bg-emerald-500',
                      m.workloadState === 'HIGH_LOAD' && 'bg-red-500',
                    )}
                    style={{ width: `${Math.min(m.occupancyPercent ?? 0, 100)}%` }}
                  />
                </div>
                <span className={cn(
                  'shrink-0 w-16 text-right rounded-full px-1.5 py-0.5 text-[10px] font-medium',
                  WORKLOAD_META[m.workloadState]?.className ?? '',
                )}>
                  {WORKLOAD_META[m.workloadState]?.label ?? '—'}
                </span>
              </div>
            ))}
          </div>

          {/* Actionable signals */}
          {occupancy.data.masters.some(m => m.workloadState === 'UNDERUTILIZED') && (
            <p className="mt-3 text-[12px] text-amber-600">
              Низкая загрузка: {occupancy.data.masters.filter(m => m.workloadState === 'UNDERUTILIZED').map(m => m.displayName).join(', ')}
            </p>
          )}
          {occupancy.data.masters.some(m => m.workloadState === 'HIGH_LOAD') && (
            <p className="mt-1 text-[12px] text-red-600">
              Перегрузка: {occupancy.data.masters.filter(m => m.workloadState === 'HIGH_LOAD').map(m => m.displayName).join(', ')}
            </p>
          )}
        </Section>
      )}

      {/* ═══ BLOCK 5: CLIENTS + SERVICES (collapsed) ═══ */}
      <div className="rounded-2xl border border-border-rest bg-white overflow-hidden">
        <button
          onClick={() => setDetailsOpen(o => !o)}
          className="flex w-full items-center justify-between p-4 text-left hover:bg-surface-tinted/30 transition-colors"
        >
          <p className="font-display text-[16px] font-semibold text-foreground">Клиенты и услуги</p>
          <ChevronDown size={16} className={cn('text-foreground/40 transition-transform', detailsOpen && 'rotate-180')} />
        </button>

        {detailsOpen && (
          <div className="border-t border-border-rest p-4 space-y-6">
            {/* Client mix */}
            {clientMix.data && clientMix.data.totalClients > 0 && (
              <div>
                <p className="text-[13px] font-medium text-foreground mb-2">Состав клиентов</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <MixCard label="Новые" value={clientMix.data.newClients} total={clientMix.data.totalClients} color="bg-blue-500" />
                  <MixCard label="Возвращаются" value={clientMix.data.returningClients} total={clientMix.data.totalClients} color="bg-violet-500" />
                  <MixCard label="Постоянные" value={clientMix.data.loyalClients} total={clientMix.data.totalClients} color="bg-emerald-500" />
                  <MixCard label="Давно не были" value={clientMix.data.lapsedClients} total={clientMix.data.totalClients} color="bg-gray-400" />
                </div>
              </div>
            )}

            {clientMix.data && clientMix.data.totalClients === 0 && (
              <p className="text-[13px] text-foreground/50">Лояльность клиентов — мало данных для анализа</p>
            )}

            {/* Service breakdown */}
            {services.data && services.data.services.length > 0 && (
              <div>
                <p className="text-[13px] font-medium text-foreground mb-2">Услуги</p>
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-left text-[12px]">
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
                          <td className="py-2 pr-3 text-right text-foreground/60">{(s.revenueKopecks / 100).toLocaleString('ru-RU')} ₽</td>
                          <td className="py-2 pr-3 text-right text-foreground/60">{s.completionRate != null ? `${Math.round(s.completionRate)}%` : '—'}</td>
                          <td className="py-2 text-right text-foreground/60">{s.avgRating?.toFixed(1) ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="sm:hidden space-y-2">
                  {services.data.services.map(s => (
                    <div key={s.serviceId} className="rounded-xl border border-border-rest bg-white p-3">
                      <p className="text-[12px] font-medium text-foreground truncate">{s.name}</p>
                      <div className="flex items-center gap-3 mt-1 text-[11px] text-foreground/60">
                        <span>{(s.revenueKopecks / 100).toLocaleString('ru-RU')} ₽</span>
                        <span>{s.completionRate != null ? `${Math.round(s.completionRate)}%` : '—'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Fee breakdown — hidden in Offline Settlement Mode. */}
            {d && showCommissionUi() && (
              <div>
                <p className="text-[13px] font-medium text-foreground mb-2">Финансы</p>
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-surface-tinted p-3 text-center">
                    <p className="text-[11px] text-foreground/50">GMV</p>
                    <p className="text-[14px] font-semibold text-foreground">{(d.gmvKopecks / 100).toLocaleString('ru-RU')} ₽</p>
                  </div>
                  <div className="rounded-xl bg-surface-tinted p-3 text-center">
                    <p className="text-[11px] text-foreground/50">Комиссия</p>
                    <p className="text-[14px] font-semibold text-foreground/50">{(d.platformFeeKopecks / 100).toLocaleString('ru-RU')} ₽</p>
                  </div>
                  <div className="rounded-xl bg-surface-tinted p-3 text-center">
                    <p className="text-[11px] text-foreground/50">К выплате</p>
                    <p className="text-[14px] font-semibold text-accent">{((d.gmvKopecks - d.platformFeeKopecks) / 100).toLocaleString('ru-RU')} ₽</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function MixCard({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  const pct = total > 0 ? Math.round(value / total * 100) : 0
  return (
    <div className="rounded-xl border border-border-rest bg-white p-3">
      <div className="flex items-center gap-1.5 mb-1">
        <div className={cn('h-2 w-2 rounded-full', color)} />
        <p className="text-[11px] text-foreground/50">{label}</p>
      </div>
      <p className="text-[16px] font-bold text-foreground">{value}</p>
      <p className="text-[10px] text-foreground/40">{pct}%</p>
    </div>
  )
}
