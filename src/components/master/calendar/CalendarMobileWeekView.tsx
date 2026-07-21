'use client'

import { memo, useEffect, useState, type RefObject } from 'react'
import { format } from 'date-fns'
import { ru } from 'date-fns/locale'
import { cn } from '@/lib/utils'
import type { Booking } from '@/types/api'
import { CalendarBookingBlock } from './CalendarBookingBlock'
import {
  bookingHeightPx,
  bookingTopPx,
  HOUR_HEIGHT_PX,
} from './calendar-utils'
import type { ProcessedDay } from './CalendarSalonWeekView'
import { GridEdgeHint, useSyncedGridScroll } from './gridScroll'

/**
 * Phase C4.2 — extracted from CalendarSalonWeekView 590-LoC monolith.
 *
 * Mobile week-view layout — simplified single-column-per-day stack
 * (vs the desktop sub-columns-per-master grid). Each day's blocks
 * are merged across masters with a coloured left border indicating
 * the assigned master.
 *
 * NowLine memo'd component travels with the mobile view since it's
 * its only consumer (desktop has its own grid overlay).
 */
interface CalendarMobileWeekViewProps {
  scrollRef: RefObject<HTMLDivElement | null>
  processedDays: ProcessedDay[]
  gridConfig: { startHour: number; endHour: number; totalRows: number; heightPx: number }
  hasToday: boolean
  onSelectBooking: (booking: Booking) => void
  masterColors: Map<string | null, string>
}

export function CalendarMobileWeekView({
  scrollRef,
  processedDays,
  gridConfig,
  hasToday,
  onSelectBooking,
  masterColors,
}: CalendarMobileWeekViewProps) {
  const dayWidth = 120
  const { headerRef, onBodyScroll, canScrollX, scrollRegionProps } = useSyncedGridScroll(scrollRef, 'Недельная сетка расписания')

  return (
    <div className="relative md:hidden flex flex-1 flex-col overflow-hidden">
      {/* Day headers — driven by the scroll of the body, never scrolled on their own. */}
      <div ref={headerRef} data-testid="mobile-week-headers" className="overflow-hidden">
        <div className="flex border-b border-border-rest/30 bg-surface-base" style={{ minWidth: `${52 + 7 * dayWidth}px` }}>
          <div className="w-11 shrink-0" />
          {processedDays.map((day) => (
            <div
              key={day.date.toISOString()}
              className={cn(
                'flex items-center justify-center gap-1 py-2 border-l border-border-rest/30',
                day.isToday && 'bg-primary/5',
              )}
              style={{ width: `${dayWidth}px`, minWidth: `${dayWidth}px` }}
            >
              <span className="text-2xs font-medium text-muted-foreground uppercase">
                {format(day.date, 'EE', { locale: ru })}
              </span>
              <span className={cn(
                'text-xs font-bold',
                day.isToday ? 'text-primary' : 'text-foreground',
              )}>
                {format(day.date, 'd')}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Grid body */}
      <div
        ref={scrollRef}
        data-testid="mobile-week-body"
        onScroll={onBodyScroll}
        {...scrollRegionProps}
        className="flex-1 overflow-auto"
        style={{ scrollBehavior: 'smooth' }}
      >
        <div
          className="relative"
          style={{ height: `${gridConfig.heightPx}px`, minWidth: `${52 + 7 * dayWidth}px` }}
        >
          {/* Time labels */}
          {Array.from({ length: gridConfig.endHour - gridConfig.startHour }, (_, i) => gridConfig.startHour + i).map((hour) => {
            const top = (hour - gridConfig.startHour) * HOUR_HEIGHT_PX
            return (
              <div key={hour} className="absolute left-0 right-0" style={{ top: `${top}px` }}>
                <span className="absolute -top-2 left-0 w-10 text-right text-2xs font-medium text-muted-foreground">
                  {String(hour).padStart(2, '0')}:00
                </span>
                <div className="absolute left-11 right-0 h-px bg-border-rest/30" />
              </div>
            )
          })}

          {/* Day columns — stacked blocks with master color border */}
          <div className="absolute left-11 right-0 top-0 flex" style={{ height: `${gridConfig.heightPx}px` }}>
            {processedDays.map((day) => {
              // Merge all master blocks into one column
              const allBlocks = day.masterColumns.flatMap((mc) => mc.blocks.filter((b) => !b.hidden))
              const allBookingMaps = day.masterColumns.reduce(
                (acc, mc) => { mc.bookingMap.forEach((v, k) => acc.set(k, v)); return acc },
                new Map<string, Booking>(),
              )

              return (
                <div
                  key={day.date.toISOString()}
                  className={cn(
                    'relative border-l border-border-rest/30',
                    day.isToday && 'bg-primary/[0.02]',
                  )}
                  style={{ width: `${dayWidth}px`, minWidth: `${dayWidth}px`, height: `${gridConfig.heightPx}px` }}
                >
                  {allBlocks.map((block) => {
                    const booking = allBookingMaps.get(block.id)
                    // F8 — Booking already has `salonMasterId?: string | null`
                    // in src/types/api.ts:25 (added with the salon CRM feature).
                    const masterColor = booking
                      ? masterColors.get(booking.salonMasterId ?? null)
                      : undefined

                    return (
                      <div key={block.id} className="absolute inset-x-0" style={{
                        top: `${bookingTopPx(block.startsAt, gridConfig.startHour)}px`,
                        height: `${bookingHeightPx(block.startsAt, block.endsAt)}px`,
                      }}>
                        {masterColor && (
                          <div className={cn('absolute left-0 top-0 bottom-0 w-1 rounded-l', masterColor)} />
                        )}
                        <CalendarBookingBlock
                          block={{ ...block, column: 0, totalColumns: 1 }}
                          topPx={0}
                          heightPx={bookingHeightPx(block.startsAt, block.endsAt)}
                          onSelect={(b) => {
                            const bk = allBookingMaps.get(b.id)
                            if (bk) onSelectBooking(bk)
                          }}
                        />
                      </div>
                    )
                  })}
                </div>
              )
            })}
          </div>

          {hasToday && <NowLine startHour={gridConfig.startHour} endHour={gridConfig.endHour} />}
        </div>
      </div>

      {canScrollX && <GridEdgeHint testId="mobile-week-body-hint" descriptionId={scrollRegionProps['aria-describedby']} />}
    </div>
  )
}

export const NowLine = memo(function NowLine({ startHour, endHour }: { startHour: number; endHour: number }) {
  // Hydration-safe pattern (matches useToday): null on first render so server +
  // initial client agree, swap to real time after mount.
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    // Same pattern as useToday: deliberate setState-in-effect to flip from null
    // (SSR-safe initial value) to a real Date after the first commit. The setInterval
    // below carries the recurring update — only the bootstrap setNow needs the disable.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(new Date())
    const timer = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(timer)
  }, [])

  if (now === null) return null

  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const gridStartMinutes = startHour * 60
  const gridEndMinutes = endHour * 60

  if (nowMinutes < gridStartMinutes || nowMinutes > gridEndMinutes) return null

  const topPx = (nowMinutes - gridStartMinutes) * (HOUR_HEIGHT_PX / 60)

  return (
    <div className="absolute left-8 right-0 z-20 pointer-events-none sm:left-10" style={{ top: `${topPx}px` }}>
      <div className="relative">
        <div className="absolute -left-1 -top-[3px] h-2 w-2 rounded-full bg-state-error" />
        <div className="h-[2px] bg-state-error" />
      </div>
    </div>
  )
})
