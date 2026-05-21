'use client'

// F101: migrated to `next/image` (prod hosts in next.config.ts remotePatterns).

import { useMemo, useRef, useEffect, useState, memo } from 'react'
import Image from 'next/image'
import { useToday } from '@/hooks/useToday'
import { isSameDay, format } from 'date-fns'
import { ru } from 'date-fns/locale'
import { CalendarBookingBlock, CalendarOverflowBadge } from './CalendarBookingBlock'
import { UNASSIGNED_KEY } from './SalonMasterFilterBar'
import {
  toCalendarBlock, resolveOverlaps, computeGridConfig, getDayRange, getWeekDays,
  getWorkingIntervals, clipBlockToDay, bookingTopPx, bookingHeightPx,
  countHiddenInCluster, HOUR_HEIGHT_PX,
  type CalendarBlock,
  type WorkingInterval,
} from './calendar-utils'
import type { Booking } from '@/types/api'
import type { SalonCalendarColumn } from '@/lib/api'
import { cn } from '@/lib/utils'
import { Inbox } from 'lucide-react'
import { useMediaQuery } from '@/hooks/useMediaQuery'

const MIN_SUB_COLUMN_WIDTH = 80

interface CalendarSalonWeekViewProps {
  date: Date
  columns: SalonCalendarColumn[]
  filteredMasterIds: Set<string> | null
  onSelectBooking: (booking: Booking) => void
}

interface DayMasterColumn {
  salonMasterId: string | null
  displayName: string
  avatarUrl: string | null
  isUnassigned: boolean
  blocks: CalendarBlock[]
  workingIntervals: WorkingInterval[]
  bookingMap: Map<string, Booking>
}

interface ProcessedDay {
  date: Date
  isToday: boolean
  masterColumns: DayMasterColumn[]
}

export function CalendarSalonWeekView({
  date,
  columns,
  filteredMasterIds,
  onSelectBooking,
}: CalendarSalonWeekViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const didScroll = useRef(false)
  const isDesktop = useMediaQuery('(min-width: 768px)')
  const days = getWeekDays(date)
  // F106: SSR-safe today via the shared hook. `today` is null during the
  // initial render and stable thereafter (useToday refreshes at local
  // midnight). Master calendar lives behind an auth guard so the null
  // window is never rendered server-side, but using the hook keeps the
  // component consistent with the rest of the codebase and removes the
  // latent hydration risk if rendering surface ever changes.
  const todayDate = useToday()
  // Wave 11a — `days[0]` is `Date | undefined`; `getWeekDays` always
  // returns 7 elements (Array.from(length:7)), so index 0 is defined.
  const today: Date = todayDate ?? days[0]!

  // Filter columns
  const visibleColumns = useMemo(() => {
    if (filteredMasterIds === null) return columns
    return columns.filter((col) => {
      const key = col.isUnassigned ? UNASSIGNED_KEY : col.salonMasterId
      return key !== null && filteredMasterIds.has(key)
    })
  }, [columns, filteredMasterIds])

  // Process each day × each master
  const processedDays = useMemo<ProcessedDay[]>(() => {
    return days.map((d) => {
      const { start: dayStart, end: dayEnd } = getDayRange(d)

      const masterColumns: DayMasterColumn[] = visibleColumns.map((col) => {
        const blocks = col.bookings
          .map(toCalendarBlock)
          .map((b) => clipBlockToDay(b, dayStart, dayEnd))
          .filter((b): b is CalendarBlock => b !== null)

        resolveOverlaps(blocks)

        const workingIntervals = getWorkingIntervals(col.schedule, d)
        const bookingMap = new Map(col.bookings.map((b) => [b.id, b]))

        return {
          salonMasterId: col.salonMasterId,
          displayName: col.displayName,
          avatarUrl: col.avatarUrl,
          isUnassigned: col.isUnassigned,
          blocks,
          workingIntervals,
          bookingMap,
        }
      })

      return { date: d, isToday: isSameDay(d, today), masterColumns }
    })
  }, [days, visibleColumns, today])

  // Unified grid config
  const gridConfig = useMemo(() => {
    const allSchedules = visibleColumns.flatMap((col) => col.schedule)
    const mergedSchedule = allSchedules.length > 0
      ? {
          // Wave 11a — length>0 guards index 0 access.
          startTime: allSchedules.reduce((min, s) => s.startTime < min ? s.startTime : min, allSchedules[0]!.startTime),
          endTime: allSchedules.reduce((max, s) => s.endTime > max ? s.endTime : max, allSchedules[0]!.endTime),
        }
      : null
    const allBlocks = processedDays.flatMap((d) => d.masterColumns.flatMap((mc) => mc.blocks))
    return computeGridConfig(mergedSchedule, allBlocks)
  }, [visibleColumns, processedDays])

  // Auto-scroll
  useEffect(() => {
    if (didScroll.current || !scrollRef.current) return
    didScroll.current = true
    const now = new Date()
    const nowMinutes = now.getHours() * 60 + now.getMinutes()
    const targetPx = (nowMinutes - gridConfig.startHour * 60) * (HOUR_HEIGHT_PX / 60) - scrollRef.current.clientHeight * 0.4
    scrollRef.current.scrollTo({ top: Math.max(0, targetPx), behavior: 'smooth' })
  }, [gridConfig.startHour])

  useEffect(() => { didScroll.current = false }, [date])

  const mastersCount = visibleColumns.length
  const hasToday = processedDays.some((d) => d.isToday)

  if (isDesktop) {
    return (
      <DesktopWeekView
        scrollRef={scrollRef}
        processedDays={processedDays}
        gridConfig={gridConfig}
        mastersCount={mastersCount}
        hasToday={hasToday}
        onSelectBooking={onSelectBooking}
      />
    )
  }

  return (
    <MobileWeekView
      scrollRef={scrollRef}
      processedDays={processedDays}
      gridConfig={gridConfig}
      hasToday={hasToday}
      onSelectBooking={onSelectBooking}
      masterColors={buildMasterColors(visibleColumns)}
    />
  )
}

// ── Desktop: full sub-columns per master per day ────────────────────────────

interface DesktopWeekViewProps {
  scrollRef: React.RefObject<HTMLDivElement | null>
  processedDays: ProcessedDay[]
  gridConfig: { startHour: number; endHour: number; totalRows: number; heightPx: number }
  mastersCount: number
  hasToday: boolean
  onSelectBooking: (booking: Booking) => void
}

function DesktopWeekView({
  scrollRef,
  processedDays,
  gridConfig,
  mastersCount,
  hasToday,
  onSelectBooking,
}: DesktopWeekViewProps) {
  const dayWidth = mastersCount * MIN_SUB_COLUMN_WIDTH
  const totalWidth = 52 + 7 * dayWidth // time labels + 7 days

  return (
    <div className="hidden md:flex flex-1 flex-col overflow-hidden">
      {/* Day headers + master sub-headers */}
      <div className="overflow-x-auto scrollbar-none">
        <div className="flex border-b border-border-rest/30 bg-surface-base" style={{ minWidth: `${totalWidth}px` }}>
          <div className="w-[52px] shrink-0" />
          {processedDays.map((day) => (
            <div
              key={day.date.toISOString()}
              className={cn(
                'flex flex-col border-l border-border-rest/30',
                day.isToday && 'bg-primary/5',
              )}
              style={{ width: `${dayWidth}px`, minWidth: `${dayWidth}px` }}
            >
              {/* Day name + date */}
              <div className="flex items-center justify-center gap-1 py-1 border-b border-border-rest/10">
                <span className="text-[10px] font-medium text-muted-foreground uppercase">
                  {format(day.date, 'EE', { locale: ru })}
                </span>
                <span className={cn(
                  'text-[11px] font-bold',
                  day.isToday ? 'text-primary' : 'text-foreground',
                )}>
                  {format(day.date, 'd')}
                </span>
              </div>
              {/* Master sub-headers */}
              <div className="flex">
                {day.masterColumns.map((mc, i) => (
                  <div
                    key={mc.salonMasterId ?? 'unassigned'}
                    className={cn(
                      'flex items-center justify-center gap-0.5 py-1',
                      mc.isUnassigned && 'bg-amber-50/50',
                      i > 0 && 'border-l border-border-rest/10',
                    )}
                    style={{ width: `${MIN_SUB_COLUMN_WIDTH}px` }}
                    title={mc.displayName}
                  >
                    {mc.isUnassigned ? (
                      <Inbox size={10} className="text-amber-600" />
                    ) : mc.avatarUrl ? (
                      <Image src={mc.avatarUrl} alt="" width={16} height={16} className="h-4 w-4 rounded-full object-cover" />
                    ) : (
                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary/10 text-[8px] font-bold text-primary">
                        {mc.displayName.charAt(0)}
                      </span>
                    )}
                    <span className={cn(
                      'text-[11px] font-medium truncate max-w-[50px]',
                      mc.isUnassigned ? 'text-amber-700' : 'text-foreground/70',
                    )}>
                      {mc.isUnassigned ? 'Нр' : mc.displayName.split(' ')[0]}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Grid body */}
      <div ref={scrollRef} className="flex-1 overflow-auto" style={{ scrollBehavior: 'smooth' }}>
        <div
          className="relative"
          style={{ height: `${gridConfig.heightPx}px`, minWidth: `${totalWidth}px` }}
        >
          {/* Time labels + hour lines */}
          {Array.from({ length: gridConfig.endHour - gridConfig.startHour }, (_, i) => gridConfig.startHour + i).map((hour) => {
            const top = (hour - gridConfig.startHour) * HOUR_HEIGHT_PX
            return (
              <div key={hour} className="absolute left-0 right-0" style={{ top: `${top}px` }}>
                <span className="absolute -top-2 left-0 w-[52px] text-right pr-1 text-[10px] font-medium text-muted-foreground">
                  {String(hour).padStart(2, '0')}:00
                </span>
                <div className="absolute left-[52px] right-0 h-px bg-border-rest/30" />
                <div className="absolute left-[52px] right-0 h-px bg-border-rest/10" style={{ top: `${HOUR_HEIGHT_PX / 2}px` }} />
              </div>
            )
          })}

          {/* Day columns */}
          <div className="absolute left-[52px] right-0 top-0 flex" style={{ height: `${gridConfig.heightPx}px` }}>
            {processedDays.map((day) => (
              <div
                key={day.date.toISOString()}
                className={cn(
                  'flex border-l border-border-rest/30',
                  day.isToday && 'bg-primary/[0.02]',
                )}
                style={{ width: `${dayWidth}px`, minWidth: `${dayWidth}px` }}
              >
                {day.masterColumns.map((mc, i) => (
                  <MasterSubColumn
                    key={mc.salonMasterId ?? 'unassigned'}
                    mc={mc}
                    gridConfig={gridConfig}
                    showBorder={i > 0}
                    onSelectBooking={onSelectBooking}
                  />
                ))}
              </div>
            ))}
          </div>

          {/* Now line */}
          {hasToday && <NowLine startHour={gridConfig.startHour} endHour={gridConfig.endHour} />}
        </div>
      </div>
    </div>
  )
}

// ── Master sub-column (memoized for performance) ─────────────────────────────

const MasterSubColumn = memo(function MasterSubColumn({
  mc,
  gridConfig,
  showBorder,
  onSelectBooking,
}: {
  mc: DayMasterColumn
  gridConfig: { startHour: number; endHour: number; heightPx: number }
  showBorder: boolean
  onSelectBooking: (booking: Booking) => void
}) {
  return (
    <div
      className={cn(
        'relative',
        mc.isUnassigned && 'bg-amber-50/20',
        showBorder && 'border-l border-border-rest/10',
      )}
      style={{ width: `${MIN_SUB_COLUMN_WIDTH}px`, height: `${gridConfig.heightPx}px` }}
    >
      {/* Non-working overlay */}
      {computeNonWorkingRanges(mc.workingIntervals, gridConfig.startHour, gridConfig.endHour).map((range, i) => (
        <div
          key={i}
          className="absolute inset-x-0 bg-surface-tinted/30 pointer-events-none z-0"
          style={{ top: `${range.topPx}px`, height: `${range.heightPx}px` }}
        />
      ))}

      {/* Blocks */}
      {mc.blocks.filter((b) => !b.hidden).map((block) => (
        <CalendarBookingBlock
          key={block.id}
          block={{ ...block, column: 0, totalColumns: 1 }}
          topPx={bookingTopPx(block.startsAt, gridConfig.startHour)}
          heightPx={bookingHeightPx(block.startsAt, block.endsAt)}
          onSelect={(b) => {
            const booking = mc.bookingMap.get(b.id)
            if (booking) onSelectBooking(booking)
          }}
        />
      ))}

      {/* Overflow */}
      {countHiddenInCluster(mc.blocks) > 0 && (
        <CalendarOverflowBadge
          count={countHiddenInCluster(mc.blocks)}
          topPx={bookingTopPx(mc.blocks.find((b) => b.hidden)!.startsAt, gridConfig.startHour)}
        />
      )}
    </div>
  )
})

// ── Mobile: simplified stacked view ─────────────────────────────────────────

interface MobileWeekViewProps {
  scrollRef: React.RefObject<HTMLDivElement | null>
  processedDays: ProcessedDay[]
  gridConfig: { startHour: number; endHour: number; totalRows: number; heightPx: number }
  hasToday: boolean
  onSelectBooking: (booking: Booking) => void
  masterColors: Map<string | null, string>
}

function MobileWeekView({
  scrollRef,
  processedDays,
  gridConfig,
  hasToday,
  onSelectBooking,
  masterColors,
}: MobileWeekViewProps) {
  const dayWidth = 120

  return (
    <div className="md:hidden flex flex-1 flex-col overflow-hidden">
      {/* Day headers */}
      <div className="overflow-x-auto scrollbar-none">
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
              <span className="text-[10px] font-medium text-muted-foreground uppercase">
                {format(day.date, 'EE', { locale: ru })}
              </span>
              <span className={cn(
                'text-[11px] font-bold',
                day.isToday ? 'text-primary' : 'text-foreground',
              )}>
                {format(day.date, 'd')}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Grid body */}
      <div ref={scrollRef} className="flex-1 overflow-auto" style={{ scrollBehavior: 'smooth' }}>
        <div
          className="relative"
          style={{ height: `${gridConfig.heightPx}px`, minWidth: `${52 + 7 * dayWidth}px` }}
        >
          {/* Time labels */}
          {Array.from({ length: gridConfig.endHour - gridConfig.startHour }, (_, i) => gridConfig.startHour + i).map((hour) => {
            const top = (hour - gridConfig.startHour) * HOUR_HEIGHT_PX
            return (
              <div key={hour} className="absolute left-0 right-0" style={{ top: `${top}px` }}>
                <span className="absolute -top-2 left-0 w-10 text-right text-[10px] font-medium text-muted-foreground">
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
                    // The pre-fix cast through `Record<string, unknown>` was a
                    // workaround that disabled TypeScript's ability to flag a
                    // future API rename — drop it.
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
    </div>
  )
}

// ── Now line ─────────────────────────────────────────────────────────────────

const NowLine = memo(function NowLine({ startHour, endHour }: { startHour: number; endHour: number }) {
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

// ── Helpers ──────────────────────────────────────────────────────────────────

function computeNonWorkingRanges(
  workingIntervals: WorkingInterval[],
  startHour: number,
  endHour: number,
): { topPx: number; heightPx: number }[] {
  const gridStartMin = startHour * 60
  const gridEndMin = endHour * 60

  if (workingIntervals.length === 0) {
    return [{ topPx: 0, heightPx: (gridEndMin - gridStartMin) * (HOUR_HEIGHT_PX / 60) }]
  }

  const ranges: { topPx: number; heightPx: number }[] = []
  const sorted = [...workingIntervals].sort((a, b) => a.startMinute - b.startMinute)

  // Wave 11a — early-exit when `workingIntervals.length === 0`; `sorted`
  // shares the source length, so [0] and [length-1] are defined and the
  // for-loop bound keeps [i] + [i+1] in-bounds.
  if (sorted[0]!.startMinute > gridStartMin) {
    const end = Math.min(sorted[0]!.startMinute, gridEndMin)
    const heightPx = (end - gridStartMin) * (HOUR_HEIGHT_PX / 60)
    if (heightPx > 0) ranges.push({ topPx: 0, heightPx })
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const gapStart = sorted[i]!.endMinute
    const gapEnd = sorted[i + 1]!.startMinute
    if (gapEnd > gapStart) {
      ranges.push({
        topPx: (gapStart - gridStartMin) * (HOUR_HEIGHT_PX / 60),
        heightPx: (gapEnd - gapStart) * (HOUR_HEIGHT_PX / 60),
      })
    }
  }

  const lastEnd = sorted[sorted.length - 1]!.endMinute
  if (lastEnd < gridEndMin) {
    const heightPx = (gridEndMin - lastEnd) * (HOUR_HEIGHT_PX / 60)
    if (heightPx > 0) {
      ranges.push({
        topPx: (lastEnd - gridStartMin) * (HOUR_HEIGHT_PX / 60),
        heightPx,
      })
    }
  }

  return ranges
}

const MASTER_COLOR_CLASSES = [
  'bg-violet-600', 'bg-blue-600', 'bg-emerald-600', 'bg-amber-600', 'bg-red-600',
  'bg-cyan-600', 'bg-orange-800', 'bg-indigo-600', 'bg-pink-700', 'bg-lime-600',
]

function buildMasterColors(columns: SalonCalendarColumn[]): Map<string | null, string> {
  const map = new Map<string | null, string>()
  columns.forEach((col, i) => {
    // Wave 11a — modulo by non-empty MASTER_COLOR_CLASSES (10 entries)
    // produces 0..9, always in-bounds.
    map.set(col.salonMasterId, MASTER_COLOR_CLASSES[i % MASTER_COLOR_CLASSES.length]!)
  })
  return map
}
