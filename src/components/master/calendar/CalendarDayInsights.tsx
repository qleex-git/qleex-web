'use client'

import { useEffect, useMemo, useState } from 'react'
import { isSameDay } from 'date-fns'
import { Clock, Plus, Radio } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useToday } from '@/hooks/useToday'
import {
  toCalendarBlock, clipBlockToDay, getDayRange, getWorkingIntervals,
  computeFreeWindows, NON_DRAGGABLE_STATUSES,
  type CalendarBlock,
} from './calendar-utils'
import type { Booking } from '@/types/api'

interface CalendarDayInsightsProps {
  date: Date
  bookings: Booking[]
  schedule: { dayOfWeek: string; startTime: string; endTime: string }[]
  /** Minimum gap worth surfacing as a "fill me" chip. */
  minGapMinutes?: number
  /** Wired in B6 (walk-in quick-add). When set, gap chips become tappable. */
  onFillGap?: (startsAt: Date) => void
}

function fmtMinute(min: number): string {
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function fmtDuration(min: number): string {
  if (min < 60) return `${min} мин`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m > 0 ? `${h} ч ${m} мин` : `${h} ч`
}

/**
 * Day-view insight band (B5): a "Сейчас / Далее" card (today only) plus
 * "свободно N мин" idle-gap chips. All time-driven UI shares ONE tick (a single
 * 30s interval here) instead of per-component timers. SSR-safe: `now` starts null
 * and is filled after mount, matching the calendar's other now-driven widgets.
 */
export function CalendarDayInsights({ date, bookings, schedule, minGapMinutes = 30, onFillGap }: CalendarDayInsightsProps) {
  const today = useToday()
  const isToday = today != null && isSameDay(date, today)

  const [now, setNow] = useState<Date | null>(null)
  useEffect(() => {
    // Only run the clock on "today" — the interval is cleaned up when the master
    // navigates to another day. A stale `now` is never read off-today (nowNext guards
    // on isToday). SSR-safe null → real Date; same pattern as the calendar NowLine.
    if (!isToday) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(new Date())
    const t = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(t)
  }, [isToday])

  const { start: dayStart, end: dayEnd } = getDayRange(date)

  // Active (slot-occupying) blocks for the day.
  const activeBlocks = useMemo<CalendarBlock[]>(() => {
    return bookings
      .map(toCalendarBlock)
      .map((b) => clipBlockToDay(b, dayStart, dayEnd))
      .filter((b): b is CalendarBlock => b !== null && !NON_DRAGGABLE_STATUSES.includes(b.status))
  }, [bookings, dayStart, dayEnd])

  const freeWindows = useMemo(() => {
    const working = getWorkingIntervals(schedule, date)
    const busy = activeBlocks.map((b) => ({
      startMinute: b.startsAt.getHours() * 60 + b.startsAt.getMinutes(),
      endMinute: b.endsAt.getHours() * 60 + b.endsAt.getMinutes(),
    }))
    return computeFreeWindows(working, busy, minGapMinutes)
  }, [schedule, date, activeBlocks, minGapMinutes])

  // Now / Next (today only).
  const nowNext = useMemo(() => {
    if (!isToday || !now) return null
    const sorted = [...activeBlocks].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
    const current = sorted.find((b) => b.startsAt <= now && b.endsAt > now) ?? null
    const next = sorted.find((b) => b.startsAt > now) ?? null
    return { current, next }
  }, [isToday, now, activeBlocks])

  const hasNowNext = nowNext && (nowNext.current || nowNext.next)
  if (!hasNowNext && freeWindows.length === 0) return null

  return (
    <div className="space-y-2 py-2">
      {/* Now / Next */}
      {hasNowNext && now && (
        <div className="flex flex-wrap items-stretch gap-2">
          {nowNext!.current && (
            <NowCard block={nowNext!.current} now={now} />
          )}
          {nowNext!.next && (
            <NextCard block={nowNext!.next} now={now} />
          )}
        </div>
      )}

      {/* Idle-gap chips */}
      {freeWindows.length > 0 && (
        <div className="flex flex-wrap gap-1.5" data-testid="idle-gap-chips">
          {freeWindows.map((w) => {
            const label = (
              <>
                <Clock size={12} className="shrink-0 text-emerald-600" />
                <span className="font-semibold">свободно {fmtDuration(w.durationMinutes)}</span>
                <span className="text-text-muted">· {fmtMinute(w.startMinute)}–{fmtMinute(w.endMinute)}</span>
              </>
            )
            const cls = 'inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-50 px-2.5 py-1 text-[12px] text-foreground'
            if (!onFillGap) {
              return <span key={w.startMinute} className={cls}>{label}</span>
            }
            const startsAt = new Date(date)
            startsAt.setHours(Math.floor(w.startMinute / 60), w.startMinute % 60, 0, 0)
            return (
              <button
                key={w.startMinute}
                type="button"
                onClick={() => onFillGap(startsAt)}
                className={cn(cls, 'transition-colors hover:bg-emerald-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40')}
              >
                {label}
                <Plus size={12} className="shrink-0 text-emerald-600" />
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function NowCard({ block, now }: { block: CalendarBlock; now: Date }) {
  const total = block.endsAt.getTime() - block.startsAt.getTime()
  const elapsed = now.getTime() - block.startsAt.getTime()
  const pct = Math.max(0, Math.min(100, total > 0 ? (elapsed / total) * 100 : 0))
  const remainingMin = Math.max(0, Math.round((block.endsAt.getTime() - now.getTime()) / 60_000))
  return (
    <div className="min-w-[160px] flex-1 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2">
      <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-primary">
        <Radio size={11} className="animate-pulse" /> Сейчас
      </div>
      <p className="mt-0.5 truncate text-[13px] font-semibold text-foreground">{block.serviceTitle}</p>
      <p className="text-[11px] text-text-muted">{block.clientName ?? 'Клиент'} · ещё {remainingMin} мин</p>
      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-primary/15">
        <div className="h-full rounded-full bg-primary transition-[width] duration-1000" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

function NextCard({ block, now }: { block: CalendarBlock; now: Date }) {
  const inMin = Math.max(0, Math.round((block.startsAt.getTime() - now.getTime()) / 60_000))
  return (
    <div className="min-w-[160px] flex-1 rounded-xl border border-border-rest bg-white px-3 py-2">
      <div className="text-[10px] font-semibold uppercase tracking-wide text-text-muted">Далее</div>
      <p className="mt-0.5 truncate text-[13px] font-semibold text-foreground">{block.serviceTitle}</p>
      <p className="text-[11px] text-text-muted">
        {block.clientName ?? 'Клиент'} · {inMin < 1 ? 'скоро' : `через ${fmtDuration(inMin)}`}
      </p>
    </div>
  )
}
