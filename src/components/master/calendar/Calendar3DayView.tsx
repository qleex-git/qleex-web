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

  useEffect(() => {
    if (!scrollRef.current) return
    const now = new Date()
    const nowMinutes = now.getHours() * 60 + now.getMinutes()
    const targetPx = (nowMinutes - gridConfig.startHour * 60) * (HOUR_HEIGHT_PX / 60) - scrollRef.current.clientHeight * 0.4
    scrollRef.current.scrollTo({ top: Math.max(0, targetPx), behavior: 'smooth' })
  }, [gridConfig.startHour])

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
