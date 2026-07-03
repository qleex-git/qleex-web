'use client'

import { useMemo, useRef, useEffect } from 'react'
import { useToday } from '@/hooks/useToday'
import { addDays, format } from 'date-fns'
import { ru } from 'date-fns/locale'
import { CalendarTimeGrid } from './CalendarTimeGrid'
import { CalendarBookingBlock } from './CalendarBookingBlock'
import {
  toCalendarBlock, resolveOverlaps, computeGridConfig, getDayRange,
  getWorkingIntervals, clipBlockToDay, bookingTopPx, bookingHeightPx,
  HOUR_HEIGHT_PX,
  type CalendarBlock,
} from './calendar-utils'
import type { Booking } from '@/types/api'

interface Calendar3DayViewProps {
  date: Date
  bookings: Booking[]
  /** Bookings from the next week (only needed when 3-day range crosses week boundary) */
  nextWeekBookings?: Booking[]
  schedule: { dayOfWeek: string; startTime: string; endTime: string }[]
  onSelectBooking: (booking: Booking) => void
}

export function Calendar3DayView({ date, bookings, nextWeekBookings, schedule, onSelectBooking }: Calendar3DayViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  // The visible range we've already auto-scrolled — so booking refetches don't re-scroll.
  const scrolledKeyRef = useRef('')
  // F106: SSR-safe today via the shared hook. Returns null during the initial
  // render and refreshes at local midnight thereafter.
  const today = useToday()
  const todayStr = today?.toDateString() ?? ''

  // Memoize the 3-day array so dependents don't recalculate every render
  const days = useMemo(() => [date, addDays(date, 1), addDays(date, 2)], [date])

  const columnHeaders = useMemo(() => days.map(d => ({
    day: format(d, 'EE', { locale: ru }),
    num: format(d, 'd'),
    isToday: d.toDateString() === todayStr,
  })), [days, todayStr])

  // Merge bookings from both weeks if 3-day range crosses a week boundary
  const allBookings = useMemo(() => {
    if (!nextWeekBookings || nextWeekBookings.length === 0) return bookings
    const ids = new Set(bookings.map(b => b.id))
    return [...bookings, ...nextWeekBookings.filter(b => !ids.has(b.id))]
  }, [bookings, nextWeekBookings])

  const allBlocks = useMemo(() => allBookings.map(toCalendarBlock), [allBookings])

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

  const todayIndex = useMemo(() => days.findIndex(d => d.toDateString() === todayStr), [days, todayStr])
  const workingIntervals = useMemo(
    // Wave 11a — `days` is a 3-element array; `findIndex>=0` confirms the
    // hit. Both fallbacks reference defined indices.
    () => getWorkingIntervals(schedule, todayIndex >= 0 ? days[todayIndex]! : days[0]!),
    [schedule, days, todayIndex],
  )

  const bookingMap = useMemo(
    () => new Map(allBookings.map(b => [b.id, b])),
    [allBookings],
  )

  const handleSelect = (block: CalendarBlock) => {
    const booking = bookingMap.get(block.id)
    if (booking) onSelectBooking(booking)
  }

  // Auto-scroll: to current time when today is in the visible 3-day window, else
  // to the first booking. Mirrors CalendarDayView's two-branch guard so we never
  // scroll to "now" on a window that doesn't contain today.
  useEffect(() => {
    const container = scrollRef.current
    if (!container) return
    // Auto-scroll ONCE per visible 3-day window — dayColumns is in the deps for the "first booking"
    // branch but changes on every booking refetch, so guard against re-scrolling the user's view.
    const key = days[0]?.toDateString() ?? ''
    if (scrolledKeyRef.current === key) return

    let targetPx: number
    if (todayIndex >= 0) {
      const now = new Date()
      const nowMinutes = now.getHours() * 60 + now.getMinutes()
      targetPx = (nowMinutes - gridConfig.startHour * 60) * (HOUR_HEIGHT_PX / 60) - container.clientHeight * 0.4
    } else {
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
          columns={3}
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
