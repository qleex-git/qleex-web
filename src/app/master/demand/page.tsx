'use client'

import { Fragment, useMemo } from 'react'
import { Card } from '@/components/ui/card'
import { notFound } from 'next/navigation'
import { TrendingUp, CalendarRange } from 'lucide-react'
import { isDemandEnabled } from '@/lib/features'
import { useDemandHeatmap } from '@/hooks/useDemand'
import { PageHeader } from '@/components/layout/PageHeader'
import { EmptyState } from '@/components/shared/EmptyState'
import { cn } from '@/lib/utils'

const DOW = ['', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const DOW_FULL = ['', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье']
const hh = (h: number) => `${String(h).padStart(2, '0')}:00`

export default function MasterDemandPage() {
  // Build-time flag guard — mirrors the backend app.demand.enabled 404.
  if (!isDemandEnabled()) notFound()

  return (
    <div className="space-y-6">
      <PageHeader title="Карта спроса" description="Когда у вас пик записей, а когда свободно" />
      <DemandContent />
    </div>
  )
}

function cellClass(count: number, max: number): string {
  if (count === 0) return 'bg-surface-tinted'
  const r = count / max
  if (r > 0.75) return 'bg-primary'
  if (r > 0.5) return 'bg-primary/70'
  if (r > 0.25) return 'bg-primary/45'
  return 'bg-primary/20'
}

function DemandContent() {
  const { data, isLoading, isError } = useDemandHeatmap()

  // Hooks must run unconditionally (before the early returns below).
  const hours = useMemo(() => {
    const hrs = data?.cells.map((c) => c.hour) ?? []
    if (hrs.length === 0) return []
    const min = Math.min(...hrs)
    const max = Math.max(...hrs)
    return Array.from({ length: max - min + 1 }, (_, i) => min + i)
  }, [data])
  const countMap = useMemo(() => {
    const m = new Map<string, number>()
    for (const c of data?.cells ?? []) m.set(`${c.dayOfWeek}-${c.hour}`, c.count)
    return m
  }, [data])

  if (isLoading) return <div className="h-64 w-full rounded-2xl motion-shimmer" />
  if (isError || !data) {
    return (
      <p className="rounded-2xl border border-state-error/20 bg-state-error/5 px-4 py-3 text-sm text-state-error">
        Не удалось загрузить карту спроса. Обновите страницу.
      </p>
    )
  }
  if (data.totalBookings === 0) {
    return (
      /* Data-accrual state: the only thing that fills the demand map is time +
         bookings, so there is no honest CTA — demoted to `compact` rather than
         given a made-up action. */
      <EmptyState size="compact" icon={<CalendarRange size={24} />} title="Пока недостаточно записей"
        description="Карта спроса появится, когда наберётся история записей за последние месяцы" />
    )
  }

  const max = Math.max(1, ...data.cells.map((c) => c.count))
  const top = data.busiest[0]

  return (
    <div className="space-y-4">
      <div data-testid="master-demand-insight" className="rounded-2xl border border-primary/20 bg-primary/5 p-4 text-sm">
        {data.peakDayOfWeek != null && (
          <p className="flex items-center gap-1.5 font-medium text-foreground">
            <TrendingUp size={15} className="text-primary" /> Пик записей — <b>{DOW_FULL[data.peakDayOfWeek]}</b>
          </p>
        )}
        {top && (
          <p className="mt-1 text-foreground/70">
            Самый загруженный слот: {DOW_FULL[top.dayOfWeek]}, {hh(top.hour)} — {top.count} запис. · можно поднять цену или добавить окна. Пустые ячейки — запустите акцию.
          </p>
        )}
      </div>

      <Card variant="flat" padding="none" className="overflow-x-auto p-3">
        <div data-testid="master-demand-grid" className="inline-grid gap-1" style={{ gridTemplateColumns: `auto repeat(${hours.length}, 28px)` }}>
          <div />
          {hours.map((h) => <div key={h} className="text-center text-2xs text-muted-foreground">{h}</div>)}
          {[1, 2, 3, 4, 5, 6, 7].map((d) => (
            <Fragment key={d}>
              <div className="pr-2 text-right text-xs font-medium leading-7 text-foreground/70">{DOW[d]}</div>
              {hours.map((h) => {
                const c = countMap.get(`${d}-${h}`) ?? 0
                return <div key={h} title={`${DOW_FULL[d]} ${hh(h)} — ${c}`} className={cn('h-7 rounded', cellClass(c, max))} />
              })}
            </Fragment>
          ))}
        </div>
      </Card>

      <p className="px-1 text-xs text-foreground/50">За последние {data.windowDays} дней · {data.totalBookings} записей. Темнее — выше спрос.</p>
    </div>
  )
}
