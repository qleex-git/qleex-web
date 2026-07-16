'use client'

import { useEffect, useState, memo } from 'react'
import { cn } from '@/lib/utils'
import { HOUR_HEIGHT_PX, wallMinutes, type GridConfig, type WorkingInterval } from './calendar-utils'

interface CalendarTimeGridProps {
  config: GridConfig
  columns?: number
  columnHeaders?: { day: string; num: string; isToday: boolean }[]
  workingIntervals?: WorkingInterval[]
  showNowLine?: boolean
  /** Vertical density px-per-hour (B4). Defaults to HOUR_HEIGHT_PX. */
  hourHeight?: number
  /** Master's IANA timezone — the now-line reads wall-clock here, not the browser zone. */
  timeZone?: string
  children: React.ReactNode
}

export function CalendarTimeGrid({
  config,
  columns = 1,
  columnHeaders,
  workingIntervals,
  showNowLine = false,
  hourHeight = HOUR_HEIGHT_PX,
  timeZone,
  children,
}: CalendarTimeGridProps) {
  const { startHour, endHour, heightPx } = config

  // Time labels
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i)

  // Non-working overlay: invert working intervals to find non-working ranges
  const nonWorkingRanges = workingIntervals
    ? computeNonWorkingRanges(workingIntervals, startHour, endHour, hourHeight)
    : []

  return (
    <div className="relative" style={{ height: `${heightPx}px` }}>
      {/* Horizontal gridlines + time labels */}
      {hours.map((hour) => {
        const top = (hour - startHour) * hourHeight
        return (
          <div key={hour} className="absolute left-0 right-0" style={{ top: `${top}px` }}>
            {/* Time label */}
            <span className="absolute -top-2 left-0 w-10 text-right text-[10px] font-semibold tabular-nums text-text-muted sm:w-12 sm:text-[11px]">
              {String(hour).padStart(2, '0')}:00
            </span>
            {/* Hour line */}
            <div className="absolute left-11 right-0 h-px bg-border-rest/40 sm:left-[52px]" />
            {/* Half-hour tick */}
            <div
              className="absolute left-11 right-0 h-px bg-border-rest/15 sm:left-[52px]"
              style={{ top: `${hourHeight / 2}px` }}
            />
          </div>
        )
      })}

      {/* Column headers for multi-day views */}
      {columnHeaders && (
        <div
          className="absolute left-11 right-0 -top-10 grid sm:left-[52px]"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {columnHeaders.map((h, i) => (
            <div
              key={i}
              className={cn(
                'flex flex-col items-center py-1 rounded-lg mx-0.5',
                h.isToday && 'bg-primary/5',
              )}
            >
              <span className={cn(
                'text-[10px] font-semibold uppercase',
                h.isToday ? 'text-primary' : 'text-text-muted',
              )}>
                {h.day}
              </span>
              <span className={cn(
                'flex h-7 w-7 items-center justify-center rounded-full text-[13px] font-bold',
                h.isToday
                  ? 'bg-primary text-white'
                  : 'text-foreground',
              )}>
                {h.num}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Non-working overlay */}
      {nonWorkingRanges.map((range, i) => (
        <div
          key={i}
          className="absolute left-11 right-0 pointer-events-none z-0 sm:left-[52px]"
          style={{
            top: `${range.topPx}px`,
            height: `${range.heightPx}px`,
            background: 'repeating-linear-gradient(-45deg, transparent, transparent 4px, rgba(0,0,0,0.02) 4px, rgba(0,0,0,0.02) 8px)',
          }}
        />
      ))}

      {/* Booking blocks container */}
      <div className="absolute left-11 right-0 top-0 sm:left-[52px]" style={{ height: `${heightPx}px` }}>
        {columns > 1 ? (
          <div className="relative h-full grid" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {children}
          </div>
        ) : (
          <div className="relative h-full">
            {children}
          </div>
        )}
      </div>

      {/* Now indicator */}
      {showNowLine && <NowLine startHour={startHour} endHour={endHour} hourHeight={hourHeight} timeZone={timeZone} />}
    </div>
  )
}

// ── Now line (memoized, self-updating) ───────────────────────────────

const NowLine = memo(function NowLine({ startHour, endHour, hourHeight = HOUR_HEIGHT_PX, timeZone }: { startHour: number; endHour: number; hourHeight?: number; timeZone?: string }) {
  // Initialise null on first render so server and client render the same (no line)
  // pre-hydration; swap in real time post-mount. Same pattern as the project-wide
  // useToday hook. `useState(new Date())` produced a hydration mismatch in any
  // path that streams this component or pre-renders it.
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

  const nowMinutes = wallMinutes(now, timeZone)
  const gridStartMinutes = startHour * 60
  const gridEndMinutes = endHour * 60

  if (nowMinutes < gridStartMinutes || nowMinutes > gridEndMinutes) return null

  const topPx = (nowMinutes - gridStartMinutes) * (hourHeight / 60)

  return (
    <div className="absolute left-8 right-0 z-20 pointer-events-none sm:left-10" style={{ top: `${topPx}px` }}>
      <div className="relative">
        <div className="absolute -left-1 -top-[4px] h-[9px] w-[9px] rounded-full bg-state-error ring-2 ring-white" />
        <div className="h-[2px] bg-state-error shadow-[0_0_4px_rgba(239,68,68,0.4)]" />
      </div>
    </div>
  )
})

// ── Non-working range computation ────────────────────────────────────

function computeNonWorkingRanges(
  workingIntervals: WorkingInterval[],
  startHour: number,
  endHour: number,
  hourHeight: number = HOUR_HEIGHT_PX,
): { topPx: number; heightPx: number }[] {
  const gridStartMin = startHour * 60
  const gridEndMin = endHour * 60
  const pxPerMin = hourHeight / 60

  if (workingIntervals.length === 0) {
    // Whole day is non-working
    return [{ topPx: 0, heightPx: (gridEndMin - gridStartMin) * pxPerMin }]
  }

  const ranges: { topPx: number; heightPx: number }[] = []
  const sorted = [...workingIntervals].sort((a, b) => a.startMinute - b.startMinute)

  // Wave 11a — `workingIntervals.length === 0` early-exits above, so
  // `sorted[0]` and `sorted[length-1]` are defined; the for-loop bound
  // `i < length-1` keeps both `sorted[i]` and `sorted[i+1]` in-bounds.
  if (sorted[0]!.startMinute > gridStartMin) {
    const end = Math.min(sorted[0]!.startMinute, gridEndMin)
    const topPx = 0
    const heightPx = (end - gridStartMin) * pxPerMin
    if (heightPx > 0) ranges.push({ topPx, heightPx })
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const gapStart = sorted[i]!.endMinute
    const gapEnd = sorted[i + 1]!.startMinute
    if (gapEnd > gapStart) {
      const topPx = (gapStart - gridStartMin) * pxPerMin
      const heightPx = (gapEnd - gapStart) * pxPerMin
      ranges.push({ topPx, heightPx })
    }
  }

  const lastEnd = sorted[sorted.length - 1]!.endMinute
  if (lastEnd < gridEndMin) {
    const topPx = (lastEnd - gridStartMin) * pxPerMin
    const heightPx = (gridEndMin - lastEnd) * pxPerMin
    if (heightPx > 0) ranges.push({ topPx, heightPx })
  }

  return ranges
}
