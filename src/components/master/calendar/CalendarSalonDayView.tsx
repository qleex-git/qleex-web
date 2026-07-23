'use client'

import { useMemo, useRef, useEffect, useState, useCallback, memo } from 'react'
import { useToday } from '@/hooks/useToday'
import { isSameDay } from 'date-fns'
import {
  DndContext, useDroppable,
  PointerSensor, TouchSensor, useSensor, useSensors,
  type DragEndEvent, type DragStartEvent,
} from '@dnd-kit/core'
import { CalendarBookingBlock, CalendarOverflowBadge } from './CalendarBookingBlock'
import { CalendarDragOverlay } from './CalendarDragOverlay'
import { CalendarSalonColumnHeaders } from './CalendarSalonColumnHeaders'
import { GridEdgeHint, useSyncedGridScroll } from './gridScroll'
import { UNASSIGNED_KEY } from './SalonMasterFilterBar'
import {
  toCalendarBlock, resolveOverlaps, computeGridConfig, getDayRange,
  getWorkingIntervals, clipBlockToDay, bookingTopPx, bookingHeightPx,
  countHiddenInCluster, computeWorkloadPercent, snapToGrid, pxToMinutes, HOUR_HEIGHT_PX,
  type CalendarBlock,
  type WorkingInterval,
} from './calendar-utils'
import { useRescheduleBooking } from '@/hooks/useBookings'
import { useAssignSalonMaster, useSetBookingResource, useInvalidateSalonCalendar } from '@/hooks/useSalonCalendarBookings'
import { toast } from 'sonner'
import type { Booking } from '@/types/api'
import type { SalonCalendarColumn } from '@/lib/api'
import { cn } from '@/lib/utils'

const MIN_COLUMN_WIDTH = 160

interface CalendarSalonDayViewProps {
  date: Date
  columns: SalonCalendarColumn[]
  filteredMasterIds: Set<string> | null // null = all
  onSelectBooking: (booking: Booking) => void
  /** Second arg is the column's id — a salon master id in 'master' mode, a resource id in 'resource' mode (null = unassigned column). */
  onSlotClick?: (time: Date, columnId: string | null) => void
  /**
   * What the columns represent. 'master' (default): dropping a booking across
   * columns reassigns its salon master. 'resource': dropping reassigns its salon
   * resource (room/equipment). Only the DnD target action differs — layout is
   * identical because `columns` already carries the regrouped shape.
   */
  groupBy?: 'master' | 'resource'
}

interface ProcessedColumn {
  column: SalonCalendarColumn
  blocks: CalendarBlock[]
  workingIntervals: WorkingInterval[]
  bookingMap: Map<string, Booking>
}

export function CalendarSalonDayView({
  date,
  columns,
  filteredMasterIds,
  onSelectBooking,
  onSlotClick,
  groupBy = 'master',
}: CalendarSalonDayViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const { headerRef, onBodyScroll, canScrollX, scrollRegionProps } = useSyncedGridScroll(
    scrollRef,
    groupBy === 'resource' ? 'Сетка дня по ресурсам' : 'Сетка дня по мастерам',
  )
  const didScroll = useRef(false)

  const { start: dayStart, end: dayEnd } = getDayRange(date)
  // F106: SSR-safe today via the shared hook.
  const today = useToday()
  const isToday = today != null && isSameDay(date, today)

  // ── DnD state ──────────────────────────────────────────────────────
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null)
  const reschedule = useRescheduleBooking()
  const assign = useAssignSalonMaster()
  const setResource = useSetBookingResource()
  const invalidate = useInvalidateSalonCalendar()

  // Reassign the booking's column target — master or resource per `groupBy`.
  // Returns a promise-less mutate; error handling matches the master path
  // (surface + refetch so the optimistic column move never silently reverts).
  const reassignColumn = useCallback(
    (bookingId: string, targetColumnId: string) => {
      const newId = targetColumnId === UNASSIGNED_KEY ? null : targetColumnId
      if (groupBy === 'resource') {
        setResource.mutate(
          { bookingId, salonResourceId: newId },
          { onError: () => { invalidate() } },
        )
      } else {
        assign.mutate(
          { bookingId, salonMasterId: newId },
          // useAssignSalonMaster already toasts on error; only add the refetch here so we
          // don't double-toast «Не удалось…».
          { onError: () => { invalidate() } },
        )
      }
    },
    [groupBy, assign, setResource, invalidate],
  )

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
  )

  // Filter columns
  const visibleColumns = useMemo(() => {
    if (filteredMasterIds === null) return columns
    return columns.filter((col) => {
      const key = col.isUnassigned ? UNASSIGNED_KEY : col.salonMasterId
      return key !== null && filteredMasterIds.has(key)
    })
  }, [columns, filteredMasterIds])

  // Process each column: blocks, overlaps, working intervals
  const processed = useMemo<ProcessedColumn[]>(() => {
    return visibleColumns.map((col) => {
      const blocks = col.bookings
        .map(toCalendarBlock)
        .map((b) => clipBlockToDay(b, dayStart, dayEnd))
        .filter((b): b is CalendarBlock => b !== null)

      resolveOverlaps(blocks)

      const workingIntervals = getWorkingIntervals(
        col.schedule.map((s) => ({
          dayOfWeek: s.dayOfWeek,
          startTime: s.startTime,
          endTime: s.endTime,
        })),
        date,
      )

      const bookingMap = new Map(col.bookings.map((b) => [b.id, b]))

      return { column: col, blocks, workingIntervals, bookingMap }
    })
  }, [visibleColumns, dayStart, dayEnd, date])

  // Global booking map for DnD lookups
  const globalBookingMap = useMemo(() => {
    const map = new Map<string, Booking>()
    processed.forEach((p) => p.bookingMap.forEach((b, k) => map.set(k, b)))
    return map
  }, [processed])

  // Unified grid config across all visible columns
  const gridConfig = useMemo(() => {
    const allSchedules = visibleColumns.flatMap((col) => col.schedule)
    const mergedSchedule = allSchedules.length > 0
      ? {
          // Wave 11a — length>0 guards index 0 access.
          startTime: allSchedules.reduce((min, s) => s.startTime < min ? s.startTime : min, allSchedules[0]!.startTime),
          endTime: allSchedules.reduce((max, s) => s.endTime > max ? s.endTime : max, allSchedules[0]!.endTime),
        }
      : null

    const allBlocks = processed.flatMap((p) => p.blocks)
    return computeGridConfig(mergedSchedule, allBlocks)
  }, [visibleColumns, processed])

  // ── DnD handlers ───────────────────────────────────────────────────

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveBlockId(event.active.id as string)
  }, [])

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    setActiveBlockId(null)

    const { active, over, delta } = event
    if (!over) return

    const bookingId = active.id as string
    const sourceColumnId = active.data.current?.columnId as string | undefined
    const targetColumnId = over.id as string

    // Compute time change
    const deltaMinutes = pxToMinutes(delta.y)
    const snappedDelta = snapToGrid(deltaMinutes)
    const timeChanged = Math.abs(snappedDelta) >= 15

    // Compute column change (skip if source is unknown)
    const columnChanged = sourceColumnId != null && sourceColumnId !== targetColumnId

    if (!timeChanged && !columnChanged) return

    const booking = globalBookingMap.get(bookingId)
    if (!booking) return

    // Calculate new start time
    if (timeChanged) {
      const originalStart = new Date(booking.startsAt)
      const newStart = new Date(originalStart.getTime() + snappedDelta * 60_000)
      const newStartISO = newStart.toISOString()

      reschedule.mutate(
        { bookingId, startsAt: newStartISO },
        {
          onSuccess: (res) => {
            if (columnChanged) {
              // reschedule CANCELS the original and mints a NEW booking → reassign the
              // SUCCESSOR, not the now-cancelled original id (which would leave the new
              // booking on its carried-over column). The column reassignment (master or
              // resource per groupBy) surfaces its own error + refetch so the move never
              // silently reverts in the UI.
              const newId = res.data.data?.newBooking?.id ?? bookingId
              reassignColumn(newId, targetColumnId)
              // reassignColumn's own mutation owns the final toast (Мастер/Ресурс назначен) —
              // don't also fire «перенесена», or a combined move shows two success toasts (and a
              // reassign 409 would land right after a «перенесена» success, contradicting it).
            } else {
              toast.success('Запись перенесена')
            }
          },
          onError: () => {
            toast.error('Не удалось перенести запись')
            invalidate()
          },
        },
      )
    } else if (columnChanged) {
      reassignColumn(bookingId, targetColumnId)
    }
  }, [globalBookingMap, reschedule, reassignColumn, invalidate])

  // ── Active block for drag overlay ──────────────────────────────────

  const activeBlock = useMemo(() => {
    if (!activeBlockId) return null
    for (const proc of processed) {
      const found = proc.blocks.find((b) => b.id === activeBlockId)
      if (found) return found
    }
    return null
  }, [activeBlockId, processed])

  const activeBlockHeight = activeBlock
    ? bookingHeightPx(activeBlock.startsAt, activeBlock.endsAt)
    : 0

  // ── Auto-scroll ────────────────────────────────────────────────────

  useEffect(() => {
    if (didScroll.current || !scrollRef.current) return
    didScroll.current = true

    const container = scrollRef.current
    let targetPx: number

    if (isToday) {
      const now = new Date()
      const nowMinutes = now.getHours() * 60 + now.getMinutes()
      targetPx = (nowMinutes - gridConfig.startHour * 60) * (HOUR_HEIGHT_PX / 60) - container.clientHeight * 0.4
    } else {
      const allBlocks = processed.flatMap((p) => p.blocks)
      if (allBlocks.length > 0) {
        // Wave 11a — length>0 guards [0]; sort returns the same array.
        const firstBlock = allBlocks.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())[0]!
        targetPx = bookingTopPx(firstBlock.startsAt, gridConfig.startHour) - HOUR_HEIGHT_PX
      } else {
        targetPx = 0
      }
    }

    container.scrollTo({ top: Math.max(0, targetPx), behavior: 'smooth' })
  }, [isToday, processed, gridConfig.startHour])

  useEffect(() => { didScroll.current = false }, [date])

  if (visibleColumns.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center py-20 text-center">
        <p className="text-sm text-muted-foreground">
          {groupBy === 'resource' ? 'Нет ресурсов и записей' : 'Нет видимых мастеров'}
        </p>
      </div>
    )
  }

  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      accessibility={{
        // F103: Russian-language announcements for assistive tech. Defaults
        // are English with raw drag IDs — admin-only surface but still
        // worth localising the few strings used during reschedule.
        announcements: {
          onDragStart: ({ active }) => `Перемещение записи ${active.id}.`,
          onDragOver: ({ active, over }) =>
            over ? `Запись ${active.id} над колонкой ${over.id}.` : `Запись ${active.id} вне колонок.`,
          onDragEnd: ({ active, over }) =>
            over ? `Запись ${active.id} перенесена в ${over.id}.` : `Перемещение записи ${active.id} отменено.`,
          onDragCancel: ({ active }) => `Перемещение записи ${active.id} отменено.`,
        },
        screenReaderInstructions: {
          draggable:
            'Чтобы переместить запись, нажмите Пробел или Enter. Стрелками выберите цель и подтвердите Пробелом. Esc отменяет перемещение.',
        },
      }}
    >
      <div className="relative flex flex-1 flex-col overflow-hidden">
        {/* Column headers — driven by the scroll of the body (see gridScroll). */}
        <div ref={headerRef} data-testid="salon-day-headers" className="overflow-hidden">
          <CalendarSalonColumnHeaders
            columns={processed.map((proc) => ({
              salonMasterId: proc.column.salonMasterId,
              displayName: proc.column.displayName,
              avatarUrl: proc.column.avatarUrl,
              isUnassigned: proc.column.isUnassigned,
              bookingCount: proc.column.bookingCount,
              workloadPercent: computeWorkloadPercent(proc.blocks, proc.workingIntervals),
            }))}
            minColumnWidth={MIN_COLUMN_WIDTH}
          />
        </div>

        {/* Scrollable grid body */}
        <div
          ref={scrollRef}
          data-testid="salon-day-body"
          onScroll={onBodyScroll}
          {...scrollRegionProps}
          className="flex-1 overflow-auto"
          style={{ scrollBehavior: 'smooth' }}
        >
          <div
            className="relative"
            style={{
              height: `${gridConfig.heightPx}px`,
              minWidth: `${visibleColumns.length * MIN_COLUMN_WIDTH + 52}px`,
            }}
          >
            {/* Time labels + hour lines */}
            {Array.from({ length: gridConfig.endHour - gridConfig.startHour }, (_, i) => gridConfig.startHour + i).map((hour) => {
              const top = (hour - gridConfig.startHour) * HOUR_HEIGHT_PX
              return (
                <div key={hour} className="absolute left-0 right-0" style={{ top: `${top}px` }}>
                  <span className="absolute -top-2 left-0 w-10 text-right text-2xs font-medium text-muted-foreground sm:w-12 sm:text-xs">
                    {String(hour).padStart(2, '0')}:00
                  </span>
                  <div className="absolute left-11 right-0 h-px bg-border-rest/30 sm:left-[52px]" />
                  <div
                    className="absolute left-11 right-0 h-px bg-border-rest/10 sm:left-[52px]"
                    style={{ top: `${HOUR_HEIGHT_PX / 2}px` }}
                  />
                </div>
              )
            })}

            {/* Columns container */}
            <div
              className="absolute left-11 right-0 top-0 flex sm:left-[52px]"
              style={{ height: `${gridConfig.heightPx}px` }}
            >
              {processed.map((proc, colIdx) => (
                <DroppableColumn
                  key={proc.column.salonMasterId ?? 'unassigned'}
                  proc={proc}
                  colIdx={colIdx}
                  gridConfig={gridConfig}
                  onSelectBooking={onSelectBooking}
                  onSlotClick={onSlotClick}
                  date={date}
                  isDragging={activeBlockId != null}
                />
              ))}
            </div>

            {/* Now line */}
            {isToday && <NowLine startHour={gridConfig.startHour} endHour={gridConfig.endHour} />}
          </div>
        </div>

        {canScrollX && <GridEdgeHint testId="salon-day-body-hint" descriptionId={scrollRegionProps['aria-describedby']} />}
      </div>

      {/* Drag overlay */}
      <CalendarDragOverlay activeBlock={activeBlock} heightPx={activeBlockHeight} />
    </DndContext>
  )
}

// ── Droppable column ─────────────────────────────────────────────────────────

function DroppableColumn({
  proc,
  colIdx,
  gridConfig,
  onSelectBooking,
  onSlotClick,
  date,
  isDragging,
}: {
  proc: ProcessedColumn
  colIdx: number
  gridConfig: { startHour: number; endHour: number; heightPx: number }
  onSelectBooking: (booking: Booking) => void
  onSlotClick?: (time: Date, salonMasterId: string | null) => void
  date: Date
  isDragging: boolean
}) {
  const droppableId = proc.column.isUnassigned ? UNASSIGNED_KEY : (proc.column.salonMasterId ?? UNASSIGNED_KEY)
  const { setNodeRef, isOver } = useDroppable({ id: droppableId })

  function handleBackgroundClick(e: React.MouseEvent<HTMLDivElement>) {
    if (!onSlotClick) return
    if (isDragging) return
    // Only fire on background, not on child booking blocks
    if (e.target !== e.currentTarget) return
    const rect = e.currentTarget.getBoundingClientRect()
    const offsetY = e.clientY - rect.top
    const rawMinutes = gridConfig.startHour * 60 + pxToMinutes(offsetY)
    const snappedMinutes = snapToGrid(rawMinutes)
    const clickedTime = new Date(date)
    clickedTime.setHours(0, 0, 0, 0)
    clickedTime.setMinutes(snappedMinutes)
    const masterId = proc.column.isUnassigned ? null : proc.column.salonMasterId
    onSlotClick(clickedTime, masterId)
  }

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events
    <div
      ref={setNodeRef}
      onClick={handleBackgroundClick}
      className={cn(
        'relative flex-1 transition-colors duration-150',
        proc.column.isUnassigned && 'bg-state-warning/5',
        colIdx > 0 && 'border-l border-border-rest/20',
        isOver && 'bg-primary/5',
      )}
      style={{ minWidth: `${MIN_COLUMN_WIDTH}px` }}
    >
      {/* Per-column non-working overlay */}
      {computeNonWorkingRanges(proc.workingIntervals, gridConfig.startHour, gridConfig.endHour).map((range, i) => (
        <div
          key={i}
          className="absolute inset-x-0 bg-surface-tinted/40 pointer-events-none z-0"
          style={{ top: `${range.topPx}px`, height: `${range.heightPx}px` }}
        />
      ))}

      {/* Booking blocks */}
      {proc.blocks.filter((b) => !b.hidden).map((block) => (
        <CalendarBookingBlock
          key={block.id}
          block={block}
          topPx={bookingTopPx(block.startsAt, gridConfig.startHour)}
          heightPx={bookingHeightPx(block.startsAt, block.endsAt)}
          onSelect={(b) => {
            const booking = proc.bookingMap.get(b.id)
            if (booking) onSelectBooking(booking)
          }}
          isDraggable
          dragColumnId={droppableId}
        />
      ))}

      {/* Overflow badge */}
      {countHiddenInCluster(proc.blocks) > 0 && (
        <CalendarOverflowBadge
          hiddenBlocks={proc.blocks.filter((b) => b.hidden)}
          topPx={bookingTopPx(proc.blocks.find((b) => b.hidden)!.startsAt, gridConfig.startHour)}
          onSelect={(b) => {
            const booking = proc.bookingMap.get(b.id)
            if (booking) onSelectBooking(booking)
          }}
        />
      )}
    </div>
  )
}

// ── Now line ─────────────────────────────────────────────────────────────────

const NowLine = memo(function NowLine({ startHour, endHour }: { startHour: number; endHour: number }) {
  // Hydration-safe: null pre-mount (server + initial client render agree on "no line")
  // then swap to real time. Same pattern as the useToday hook.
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

// ── Non-working range computation ────────────────────────────────────────────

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

  // Wave 11a — `workingIntervals.length === 0` early-exits above; sorted
  // shares the array's length so `[0]` and `[length-1]` are defined, and
  // the for-loop bound covers `[i]` + `[i+1]`.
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
