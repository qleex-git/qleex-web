'use client'

import { useMemo, useRef, useEffect } from 'react'
import { isSameDay } from 'date-fns'
import { CalendarTimeGrid } from './CalendarTimeGrid'
import { CalendarBookingBlock, CalendarOverflowBadge } from './CalendarBookingBlock'
import {
  toCalendarBlock, resolveOverlaps, computeGridConfig, getDayRange,
  getWorkingIntervals, clipBlockToDay, bookingTopPx, bookingHeightPx,
  countHiddenInCluster, HOUR_HEIGHT_PX,
  type CalendarBlock,
} from './calendar-utils'
import type { Booking } from '@/types/api'

interface CalendarDayViewProps {
  date: Date
  bookings: Booking[]
  schedule: { dayOfWeek: string; startTime: string; endTime: string }[]
  onSelectBooking: (booking: Booking) => void
}

export function CalendarDayView({ date, bookings, schedule, onSelectBooking }: CalendarDayViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const didScroll = useRef(false)

  const { start: dayStart, end: dayEnd } = getDayRange(date)
  const isToday = isSameDay(date, new Date())

  // Working intervals for this day
  const workingIntervals = useMemo(
    () => getWorkingIntervals(schedule, date),
    [schedule, date],
  )

  // Schedule for grid range (first working interval of the day)
  const daySchedule = useMemo(() => {
    if (workingIntervals.length === 0) return null
    const first = workingIntervals[0]
    const last = workingIntervals[workingIntervals.length - 1]
    return {
      startTime: `${String(Math.floor(first.startMinute / 60)).padStart(2, '0')}:${String(first.startMinute % 60).padStart(2, '0')}`,
      endTime: `${String(Math.floor(last.endMinute / 60)).padStart(2, '0')}:${String(last.endMinute % 60).padStart(2, '0')}`,
    }
  }, [workingIntervals])

  // Filter + clip + resolve overlaps
  const { blocks, gridConfig } = useMemo(() => {
    const dayBlocks = bookings
      .map(toCalendarBlock)
      .map(b => clipBlockToDay(b, dayStart, dayEnd))
      .filter((b): b is CalendarBlock => b !== null)

    const config = computeGridConfig(daySchedule, dayBlocks)
    resolveOverlaps(dayBlocks)
    return { blocks: dayBlocks, gridConfig: config }
  }, [bookings, dayStart, dayEnd, daySchedule])

  // Lookup: booking id → Booking for onSelect
  const bookingMap = useMemo(
    () => new Map(bookings.map(b => [b.id, b])),
    [bookings],
  )

  // Auto-scroll on mount
  useEffect(() => {
    if (didScroll.current || !scrollRef.current) return
    didScroll.current = true

    const container = scrollRef.current
    let targetPx: number

    if (isToday) {
      const now = new Date()
      const nowMinutes = now.getHours() * 60 + now.getMinutes()
      targetPx = (nowMinutes - gridConfig.startHour * 60) * (HOUR_HEIGHT_PX / 60) - container.clientHeight * 0.4
    } else if (blocks.length > 0) {
      targetPx = bookingTopPx(blocks[0].startsAt, gridConfig.startHour) - HOUR_HEIGHT_PX
    } else {
      targetPx = 0
    }

    container.scrollTo({ top: Math.max(0, targetPx), behavior: 'smooth' })
  }, [isToday, blocks, gridConfig.startHour])

  // Reset scroll guard on date change
  useEffect(() => { didScroll.current = false }, [date])

  const handleSelect = (block: CalendarBlock) => {
    const booking = bookingMap.get(block.id)
    if (booking) onSelectBooking(booking)
  }

  const hiddenCount = countHiddenInCluster(blocks)

  return (
    <div ref={scrollRef} className="overflow-y-auto flex-1" style={{ scrollBehavior: 'smooth' }}>
      <div className="px-1 pb-8 pt-2">
        <CalendarTimeGrid
          config={gridConfig}
          workingIntervals={workingIntervals}
          showNowLine={isToday}
        >
          {blocks.filter(b => !b.hidden).map(block => (
            <CalendarBookingBlock
              key={block.id}
              block={block}
              topPx={bookingTopPx(block.startsAt, gridConfig.startHour)}
              heightPx={bookingHeightPx(block.startsAt, block.endsAt)}
              onSelect={handleSelect}
            />
          ))}
          {hiddenCount > 0 && (
            <CalendarOverflowBadge
              count={hiddenCount}
              topPx={bookingTopPx(blocks.find(b => b.hidden)!.startsAt, gridConfig.startHour)}
            />
          )}
        </CalendarTimeGrid>
      </div>
    </div>
  )
}
