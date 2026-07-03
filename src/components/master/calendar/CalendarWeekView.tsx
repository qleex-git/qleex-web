'use client'

import { useMemo, useRef, useEffect } from 'react'
import { useTodayDateString } from '@/hooks/useToday'
import { CalendarTimeGrid } from './CalendarTimeGrid'
import { CalendarBookingBlock } from './CalendarBookingBlock'
import {
  toCalendarBlock, resolveOverlaps, computeGridConfig, getDayRange, getWeekDays,
  getWorkingIntervals, clipBlockToDay, bookingTopPx, bookingHeightPx,
  formatColumnHeader, HOUR_HEIGHT_PX,
  type CalendarBlock,
} from './calendar-utils'
import type { Booking } from '@/types/api'

interface CalendarWeekViewProps {
  date: Date
  bookings: Booking[]
  schedule: { dayOfWeek: string; startTime: string; endTime: string }[]
  onSelectBooking: (booking: Booking) => void
}

export function CalendarWeekView({ date, bookings, schedule, onSelectBooking }: CalendarWeekViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  // The visible range we've already auto-scrolled — so booking refetches (confirm/cancel/create)
  // don't yank the scroll back to "now"/first-booking after the user scrolled elsewhere.
  const scrolledKeyRef = useRef('')
  const days = getWeekDays(date)
  // SSR-safe: server emits no "today" highlight; client adds it post-hydration.
  const todayStr = useTodayDateString() ?? ''

  // Column headers
  const columnHeaders = useMemo(() => days.map(d => ({
    ...formatColumnHeader(d),
    isToday: d.toDateString() === todayStr,
  })), [days, todayStr])

  // Global grid config (union of all days)
  const allBlocks = useMemo(() => bookings.map(toCalendarBlock), [bookings])

  const scheduleRange = useMemo(() => {
    if (schedule.length === 0) return null
    const starts = schedule.map(s => s.startTime).sort()
    const ends = schedule.map(s => s.endTime).sort()
    // Wave 11a — length>0 guards both indexed reads.
    return { startTime: starts[0]!, endTime: ends[ends.length - 1]! }
  }, [schedule])

  const gridConfig = useMemo(
    () => computeGridConfig(scheduleRange, allBlocks),
    [scheduleRange, allBlocks],
  )

  // Per-day blocks with overlap resolution
  const dayColumns = useMemo(() => {
    return days.map(d => {
      const { start, end } = getDayRange(d)
      const dayBlocks = allBlocks
        .map(b => clipBlockToDay(b, start, end))
        .filter((b): b is CalendarBlock => b !== null)
      resolveOverlaps(dayBlocks)
      return dayBlocks.filter(b => !b.hidden)
    })
  }, [days, allBlocks])

  // Working intervals (use first day that has schedule, for now line)
  const todayIndex = days.findIndex(d => d.toDateString() === todayStr)
  const workingIntervals = useMemo(
    // Wave 11a — findIndex>=0 guarantees days[todayIndex] is defined.
    () => todayIndex >= 0 ? getWorkingIntervals(schedule, days[todayIndex]!) : [],
    [schedule, days, todayIndex],
  )

  // Booking lookup
  const bookingMap = useMemo(
    () => new Map(bookings.map(b => [b.id, b])),
    [bookings],
  )

  const handleSelect = (block: CalendarBlock) => {
    const booking = bookingMap.get(block.id)
    if (booking) onSelectBooking(booking)
  }

  // Auto-scroll: to current time when today is in the visible week, else to the
  // first booking. Mirrors CalendarDayView's two-branch guard so we never scroll
  // to "now" on a week that doesn't contain today.
  useEffect(() => {
    const container = scrollRef.current
    if (!container) return
    // Auto-scroll ONCE per visible week (keyed on its first day) — dayColumns is in the deps for the
    // "first booking" branch, but it changes on every booking refetch, so guard against re-scrolling.
    const key = days[0]?.toDateString() ?? ''
    if (scrolledKeyRef.current === key) return

    let targetPx: number
    if (todayIndex >= 0) {
      const now = new Date()
      const nowMinutes = now.getHours() * 60 + now.getMinutes()
      targetPx = (nowMinutes - gridConfig.startHour * 60) * (HOUR_HEIGHT_PX / 60) - container.clientHeight * 0.4
    } else {
      // First booking across all visible days (columns are day-ordered, blocks
      // within a column are time-ordered after resolveOverlaps).
      const firstBlock = dayColumns
        .flat()
        .reduce<CalendarBlock | null>(
          (earliest, b) => (earliest === null || b.startsAt < earliest.startsAt ? b : earliest),
          null,
        )
      if (!firstBlock) return // bookings not loaded yet — retry next render, don't mark done
      targetPx = bookingTopPx(firstBlock.startsAt, gridConfig.startHour) - HOUR_HEIGHT_PX
    }

    scrolledKeyRef.current = key
    container.scrollTo({ top: Math.max(0, targetPx), behavior: 'smooth' })
  }, [days, gridConfig.startHour, todayIndex, dayColumns])

  return (
    <div ref={scrollRef} className="overflow-y-auto flex-1" style={{ scrollBehavior: 'smooth' }}>
      <div className="px-1 pb-8 pt-12">
        <CalendarTimeGrid
          config={gridConfig}
          columns={7}
          columnHeaders={columnHeaders}
          workingIntervals={workingIntervals}
          showNowLine={todayIndex >= 0}
        >
          {dayColumns.map((blocks, colIdx) => (
            <div key={colIdx} className="relative" style={{ height: `${gridConfig.heightPx}px` }}>
              {blocks.map(block => (
                <CalendarBookingBlock
                  key={block.id}
                  block={{ ...block, column: 0, totalColumns: 1 }}
                  topPx={bookingTopPx(block.startsAt, gridConfig.startHour)}
                  heightPx={bookingHeightPx(block.startsAt, block.endsAt)}
                  onSelect={handleSelect}
                />
              ))}
            </div>
          ))}
        </CalendarTimeGrid>
      </div>
    </div>
  )
}
