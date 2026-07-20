'use client'

import { useMemo, useRef, useEffect, useState, useCallback } from 'react'
import { useToday } from '@/hooks/useToday'
import { isSameDay } from 'date-fns'
import {
  DndContext,
  PointerSensor, TouchSensor, useSensor, useSensors,
  type DragStartEvent, type DragMoveEvent, type DragEndEvent,
} from '@dnd-kit/core'
import { useGesture } from '@use-gesture/react'
import {
  Popover, PopoverContent, PopoverTrigger,
} from '@/components/ui/popover'
import { CalendarTimeGrid } from './CalendarTimeGrid'
import { CalendarBookingBlock, CalendarOverflowBadge } from './CalendarBookingBlock'
import { CalendarBlockPreview } from './CalendarBlockPreview'
import { CalendarDragOverlay } from './CalendarDragOverlay'
import {
  toCalendarBlock, resolveOverlaps, computeGridConfig, getDayRange,
  getWorkingIntervals, clipBlockToDay, bookingTopPx, bookingHeightPx,
  countHiddenInCluster, snapToGrid, pxToMinutes, formatBlockTime,
  hasIntervalConflict, wallMinutes,
  HOUR_HEIGHT_PX, SLOT_SNAP_MINUTES,
  type CalendarBlock, type BookingInterval,
} from './calendar-utils'
import { useConfirmBooking, useArriveBooking, useCompleteBooking, useNoShow } from '@/hooks/useBookings'
import { useDeferredMove } from '@/hooks/useDeferredMove'
import { useResizeBooking } from '@/hooks/useResizeBooking'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

import type { Booking } from '@/types/api'

interface CalendarDayViewProps {
  date: Date
  bookings: Booking[]
  schedule: { dayOfWeek: string; startTime: string; endTime: string }[]
  onSelectBooking: (booking: Booking) => void
  onSlotClick?: (time: Date) => void
  /** Send the client a notification when a booking is drag-moved. Default ON. */
  notifyClientOnMove?: boolean
  /** Vertical density px-per-hour (B4 density). Defaults to HOUR_HEIGHT_PX. */
  hourHeight?: number
  /** Horizontal swipe → previous (-1) / next (+1) day (B4 gestures). */
  onNavigateDay?: (dir: 1 | -1) => void
  /** Pinch out (+1, comfortable) / in (-1, compact) → density step (B4 gestures). */
  onPinchStep?: (dir: 1 | -1) => void
  /** Master's IANA timezone — positions/labels read wall-clock here, not the browser zone. */
  timeZone?: string
}

export function CalendarDayView({
  date, bookings, schedule, onSelectBooking, onSlotClick,
  notifyClientOnMove = true, hourHeight = HOUR_HEIGHT_PX, onNavigateDay, onPinchStep, timeZone,
}: CalendarDayViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const didScroll = useRef(false)
  const isDesktop = useMediaQuery('(min-width: 768px)')

  // Hover preview state (desktop only)
  const [previewBlockId, setPreviewBlockId] = useState<string | null>(null)
  const hoverTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)

  // ── Drag-to-move state (B1) + deferred-undo commit (B2) ──────────────
  const { enqueueMove } = useDeferredMove()
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null)
  const [candidateStart, setCandidateStart] = useState<Date | null>(null)
  // Refs let the drag handlers read live values without re-subscribing the
  // DndContext callbacks (and let the hover guard see "are we dragging?").
  const draggingRef = useRef(false)
  // The a11y announcement closures are captured at render time but fire on dnd
  // events — reading state would be one render stale. The ref mirrors the live
  // candidate: reset at drag-start, updated each move, read at end. It is NOT
  // cleared in onDragEnd so the "moved to HH:MM" announcement reflects the real
  // committed target (null ⇒ a sub-slot no-op ⇒ "отменено").
  const candidateStartRef = useRef<Date | null>(null)

  const sensors = useSensors(
    // Mouse: an 8px move distinguishes a click (open detail) from a drag.
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    // Touch: a 250ms long-press starts the drag; a quick tap opens the detail,
    // and a pre-delay finger move (>5px) scrolls (block uses touch-action pan-y).
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
  )

  // Quick action mutations
  const confirmMut = useConfirmBooking()
  const arriveMut = useArriveBooking()
  const completeMut = useCompleteBooking()
  const noShowMut = useNoShow()
  // Destructure the stable `mutate` (the mutation object is a fresh ref each render) so handleResize's
  // useCallback identity is stable and doesn't re-render every block on unrelated state changes.
  const { mutate: resizeBooking } = useResizeBooking()
  // In-flight gate so a duplicate resize (e.g. a ghost pointerup) can't fire a second /move before
  // the first settles. A ref keeps it out of render state (no re-render of every block per resize).
  const resizingRef = useRef(false)
  // Same idea for the hover-preview quick actions: a fast double-click before the
  // popover unmounts could otherwise double-submit a status transition. Only one
  // preview is open at a time, so a single shared gate is enough.
  const quickActionRef = useRef(false)
  const runQuickAction = useCallback(
    (mutate: (id: string, opts: { onSettled: () => void }) => void, id: string) => {
      if (quickActionRef.current) return
      quickActionRef.current = true
      mutate(id, { onSettled: () => { quickActionRef.current = false } })
      setPreviewBlockId(null)
    },
    [],
  )

  // Cleanup hover timer on unmount
  useEffect(() => {
    return () => {
      if (hoverTimeout.current) clearTimeout(hoverTimeout.current)
    }
  }, [])

  const { start: dayStart, end: dayEnd } = getDayRange(date)
  // F106: useToday returns null during initial render → isToday=false until
  // hydration, after which the hook resolves to the actual current date.
  const today = useToday()
  const isToday = today != null && isSameDay(date, today)

  const workingIntervals = useMemo(
    () => getWorkingIntervals(schedule, date),
    [schedule, date],
  )

  const daySchedule = useMemo(() => {
    if (workingIntervals.length === 0) return null
    // Wave 11a — length>0 proves index 0 and length-1 are defined.
    const first = workingIntervals[0]!
    const last = workingIntervals[workingIntervals.length - 1]!
    return {
      startTime: `${String(Math.floor(first.startMinute / 60)).padStart(2, '0')}:${String(first.startMinute % 60).padStart(2, '0')}`,
      endTime: `${String(Math.floor(last.endMinute / 60)).padStart(2, '0')}:${String(last.endMinute % 60).padStart(2, '0')}`,
    }
  }, [workingIntervals])

  const { blocks, gridConfig } = useMemo(() => {
    const dayBlocks = bookings
      .map(toCalendarBlock)
      .map(b => clipBlockToDay(b, dayStart, dayEnd))
      .filter((b): b is CalendarBlock => b !== null)

    const config = computeGridConfig(daySchedule, dayBlocks, hourHeight, timeZone)
    resolveOverlaps(dayBlocks)
    return { blocks: dayBlocks, gridConfig: config }
  }, [bookings, dayStart, dayEnd, daySchedule, hourHeight, timeZone])

  const bookingMap = useMemo(
    () => new Map(bookings.map(b => [b.id, b])),
    [bookings],
  )

  // ── Active drag geometry ─────────────────────────────────────────────
  // Anchor on the raw booking (not the clipped block) so the new time is correct
  // even for the rare day-boundary-clipped block; same anchor drives ghost + commit.
  const active = useMemo(() => {
    if (!activeBlockId) return null
    const booking = bookingMap.get(activeBlockId)
    if (!booking) return null
    const start = new Date(booking.startsAt)
    const end = new Date(booking.endsAt)
    return {
      start,
      end,
      durationMs: end.getTime() - start.getTime(),
      height: bookingHeightPx(start, end, hourHeight),
      block: blocks.find(b => b.id === activeBlockId) ?? null,
    }
  }, [activeBlockId, bookingMap, blocks, hourHeight])

  // In-memory interval index of the day's OTHER occupied bookings (everything the
  // gist constraint counts: non-CANCELLED, minus the booking being dragged). Fast
  // green/red verdict for the ghost; the server 409 is the final arbiter on commit.
  const occupiedIntervals = useMemo<BookingInterval[]>(() => {
    return bookings
      .filter(b => b.id !== activeBlockId && b.status !== 'CANCELLED')
      .map(b => ({ start: new Date(b.startsAt).getTime(), end: new Date(b.endsAt).getTime() }))
  }, [bookings, activeBlockId])

  const conflictsAt = useCallback((startMs: number): boolean => {
    if (!active) return false
    return hasIntervalConflict(startMs, startMs + active.durationMs, occupiedIntervals)
  }, [active, occupiedIntervals])

  // Does the live candidate land on an occupied slot? Drives the ghost colour.
  const candidateConflict = useMemo(
    () => (active && candidateStart ? conflictsAt(candidateStart.getTime()) : false),
    [active, candidateStart, conflictsAt],
  )

  // Returns the snapped target — or null when the drag is still within the same
  // 15-min slot (sub-slot jitter shows no ghost and commits nothing).
  const candidateFor = useCallback((deltaY: number): Date | null => {
    if (!active) return null
    const snapped = snapToGrid(pxToMinutes(deltaY, hourHeight))
    if (Math.abs(snapped) < SLOT_SNAP_MINUTES) return null
    return new Date(active.start.getTime() + snapped * 60_000)
  }, [active, hourHeight])

  const handleDragStart = useCallback((e: DragStartEvent) => {
    draggingRef.current = true
    candidateStartRef.current = null
    setActiveBlockId(e.active.id as string)
    setCandidateStart(null)
    // Close any open hover preview so it doesn't float over the drag.
    setPreviewBlockId(null)
    if (hoverTimeout.current) clearTimeout(hoverTimeout.current)
  }, [])

  const handleDragMove = useCallback((e: DragMoveEvent) => {
    const c = candidateFor(e.delta.y)
    candidateStartRef.current = c
    setCandidateStart(c)
  }, [candidateFor])

  const handleDragEnd = useCallback((e: DragEndEvent) => {
    draggingRef.current = false
    const id = e.active.id as string
    // Use the SAME candidateFor that drove the ghost — so the commit can never
    // diverge from what the user saw (and the sub-slot no-op = null path is shared).
    const candidate = candidateFor(e.delta.y)
    // Clear the ghost; leave candidateStartRef intact so the a11y announcement
    // reflects the committed target (or null for a sub-slot no-op).
    setActiveBlockId(null)
    setCandidateStart(null)

    if (!candidate) { candidateStartRef.current = null; return }

    const booking = bookingMap.get(id)
    if (!booking) { candidateStartRef.current = null; return }

    // Red drop → snap back, don't even call the server (the ghost already warned).
    if (conflictsAt(candidate.getTime())) {
      candidateStartRef.current = null
      toast.error('Это время занято. Запись осталась на месте')
      return
    }

    // Optimistic move + 5s "Отменить" buffer; the real API fires on timeout (B2).
    enqueueMove({
      bookingId: id,
      startsAt: candidate.toISOString(),
      notifyClient: notifyClientOnMove,
    })
  }, [bookingMap, enqueueMove, notifyClientOnMove, conflictsAt, candidateFor])

  const handleDragCancel = useCallback(() => {
    draggingRef.current = false
    candidateStartRef.current = null
    setActiveBlockId(null)
    setCandidateStart(null)
  }, [])

  // Auto-scroll: to current time (today) or first booking (other days)
  // Don't mark as scrolled if no data yet — retry when bookings arrive
  useEffect(() => {
    if (didScroll.current || !scrollRef.current) return

    const container = scrollRef.current
    let targetPx: number

    if (isToday) {
      const nowMinutes = wallMinutes(new Date(), timeZone)
      targetPx = (nowMinutes - gridConfig.startHour * 60) * (hourHeight / 60) - container.clientHeight * 0.4
      didScroll.current = true
    } else if (blocks.length > 0) {
      // Wave 11a — length>0 proves index 0 is defined.
      targetPx = bookingTopPx(blocks[0]!.startsAt, gridConfig.startHour, hourHeight, timeZone) - hourHeight
      didScroll.current = true
    } else {
      // No bookings loaded yet — don't lock out future scroll attempts
      return
    }

    container.scrollTo({ top: Math.max(0, targetPx), behavior: 'smooth' })
  }, [isToday, blocks, gridConfig.startHour, hourHeight, timeZone])

  useEffect(() => { didScroll.current = false }, [date])
  // A density change rescales the grid; re-anchor (to now / first booking) so the
  // viewport doesn't keep a now-meaningless pixel scrollTop pointing at a wrong time.
  useEffect(() => { didScroll.current = false }, [hourHeight])

  const handleSelect = useCallback((block: CalendarBlock) => {
    setPreviewBlockId(null)
    const booking = bookingMap.get(block.id)
    if (booking) onSelectBooking(booking)
  }, [bookingMap, onSelectBooking])

  // T0.7 — in-grid resize: commit a new duration immediately (start unchanged).
  const handleResize = useCallback((blockId: string, durationMinutes: number) => {
    const booking = bookingMap.get(blockId)
    if (!booking || resizingRef.current) return
    resizingRef.current = true
    resizeBooking(
      { bookingId: blockId, startsAt: booking.startsAt, durationMinutes, notifyClient: notifyClientOnMove },
      { onSettled: () => { resizingRef.current = false } },
    )
  }, [bookingMap, resizeBooking, notifyClientOnMove])

  const handleOpenDetail = useCallback((blockId: string) => {
    setPreviewBlockId(null)
    const booking = bookingMap.get(blockId)
    if (booking) onSelectBooking(booking)
  }, [bookingMap, onSelectBooking])

  // Hover handlers for desktop preview
  const handleBlockHover = useCallback((blockId: string) => {
    if (!isDesktop) return
    // Never open the hover preview while a drag is in progress.
    if (draggingRef.current) return
    if (hoverTimeout.current) clearTimeout(hoverTimeout.current)
    hoverTimeout.current = setTimeout(() => setPreviewBlockId(blockId), 350)
  }, [isDesktop])

  const handleBlockLeave = useCallback(() => {
    if (hoverTimeout.current) clearTimeout(hoverTimeout.current)
    // Close after a short delay — gives time to move to the popover
    hoverTimeout.current = setTimeout(() => setPreviewBlockId(null), 300)
  }, [])

  // Empty slot click handler
  const handleGridClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!onSlotClick) return
    // Only handle clicks on the grid background, not on blocks
    const target = e.target as HTMLElement
    if (target.closest('button')) return

    const rect = e.currentTarget.getBoundingClientRect()
    const offsetY = e.clientY - rect.top
    const totalMinutes = gridConfig.startHour * 60 + pxToMinutes(offsetY, hourHeight)
    const snappedMinutes = Math.round(totalMinutes / SLOT_SNAP_MINUTES) * SLOT_SNAP_MINUTES
    const hours = Math.floor(snappedMinutes / 60)
    const minutes = snappedMinutes % 60

    const clickDate = new Date(date)
    clickDate.setHours(hours, minutes, 0, 0)
    onSlotClick(clickDate)
  }, [onSlotClick, gridConfig.startHour, date, hourHeight])

  // ── Container gestures (B4): horizontal swipe = day nav, pinch = density ──────
  // dnd-kit owns the vertical long-press drag on blocks; @use-gesture only handles
  // a horizontal (axis:'x') swipe + pinch on the scroll container, so the two never
  // fight for the pointer. filterTaps avoids a stray tap counting as a swipe.
  useGesture(
    {
      onDragEnd: ({ swipe: [swipeX], tap }) => {
        if (tap || !onNavigateDay) return
        if (swipeX === -1) onNavigateDay(1)      // swipe left → next day
        else if (swipeX === 1) onNavigateDay(-1) // swipe right → previous day
      },
      onPinchEnd: ({ movement: [scale] }) => {
        if (!onPinchStep) return
        if (scale > 1.1) onPinchStep(1)       // spread → roomier
        else if (scale < 0.9) onPinchStep(-1) // pinch → denser
      },
    },
    {
      target: scrollRef,
      drag: { axis: 'x', filterTaps: true, threshold: 10, pointer: { touch: true } },
      pinch: { pointer: { touch: true } },
      // passive:false so @use-gesture can preventDefault during an active pinch/x-swipe — otherwise a
      // two-finger pinch BOTH steps density AND vertically scrolls the grid (touch-action:pan-y blocks
      // native zoom but not the scroll component). One-finger vertical scroll is unaffected (drag is axis:'x').
      eventOptions: { passive: false },
    },
  )

  const hiddenCount = countHiddenInCluster(blocks)
  const candidateTopPx = candidateStart ? bookingTopPx(candidateStart, gridConfig.startHour, hourHeight, timeZone) : 0

  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragMove={handleDragMove}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
      accessibility={{
        announcements: {
          onDragStart: ({ active }) => `Перемещение записи ${active.id}.`,
          onDragOver: () => '',
          onDragMove: () =>
            candidateStartRef.current ? `Новое время ${formatBlockTime(candidateStartRef.current)}.` : '',
          onDragEnd: ({ active }) =>
            candidateStartRef.current
              ? `Запись ${active.id} перенесена на ${formatBlockTime(candidateStartRef.current)}.`
              : `Перемещение записи ${active.id} отменено.`,
          onDragCancel: ({ active }) => `Перемещение записи ${active.id} отменено.`,
        },
        screenReaderInstructions: {
          draggable:
            'Чтобы перенести запись, удерживайте и тяните вверх или вниз. Отпустите на нужном времени.',
        },
      }}
    >
      {/* touch-action: pan-y keeps native vertical scroll but suppresses native
          pinch-zoom + horizontal pan, so the density pinch / day-swipe gestures
          own those axes instead of fighting the browser. */}
      <div ref={scrollRef} className="overflow-y-auto flex-1" style={{ scrollBehavior: 'smooth', touchAction: 'pan-y' }}>
        <div className="px-1 pb-8 pt-2">
          <CalendarTimeGrid
            config={gridConfig}
            workingIntervals={workingIntervals}
            showNowLine={isToday}
            hourHeight={hourHeight}
            timeZone={timeZone}
          >
            {/* Clickable grid background for empty slot creation */}
            {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events */}
            <div
              className="absolute inset-0 cursor-pointer"
              onClick={handleGridClick}
              style={{ zIndex: 0 }}
            />

            {/* Drag target ghost + live time tooltip (B1) — green=free / red=occupied (B3) */}
            {active && candidateStart && (
              <div
                className={cn(
                  'absolute left-0 right-1 z-20 rounded-lg border-2 border-dashed pointer-events-none',
                  candidateConflict
                    ? 'border-state-error/70 bg-state-error/10'
                    : 'border-state-success/70 bg-state-success/10',
                )}
                style={{ top: `${candidateTopPx}px`, height: `${active.height}px` }}
              >
                <span
                  className={cn(
                    'absolute -top-2.5 left-1 rounded-full px-1.5 py-0.5 text-2xs font-semibold leading-none text-white shadow-sm whitespace-nowrap',
                    // Solid pill carries white label text — keep an explicit dark pair
                    // rather than a state token (the dark token is too light for white).
                    candidateConflict ? 'bg-state-error' : 'bg-emerald-600 dark:bg-emerald-700',
                  )}
                >
                  {/* FROM = the raw booking start — the SAME anchor candidateFor/commit
                      use, so the arrow never lies. (For all real bookings the raw start
                      equals the on-grid start; they differ only for the domain-impossible
                      midnight-crossing case.) */}
                  {`${formatBlockTime(active.start)} → `}{formatBlockTime(candidateStart)}
                  {candidateConflict ? ' · занято' : ''}
                </span>
              </div>
            )}

            {blocks.filter(b => !b.hidden).map(block => {
              const topPx = bookingTopPx(block.startsAt, gridConfig.startHour, hourHeight, timeZone)
              const heightPx = bookingHeightPx(block.startsAt, block.endsAt, hourHeight)

              // On desktop, wrap in Popover for hover preview
              if (isDesktop) {
                return (
                  <Popover
                    key={block.id}
                    open={previewBlockId === block.id}
                    onOpenChange={(open) => {
                      if (!open) { setPreviewBlockId(null); return }
                      // Never let Radix open the hover preview mid-drag (focus/pointer
                      // events on the dragged trigger could otherwise float it over the ghost).
                      if (!draggingRef.current) setPreviewBlockId(block.id)
                    }}
                  >
                    <PopoverTrigger asChild>
                      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions */}
                      <div
                        onMouseEnter={() => handleBlockHover(block.id)}
                        onMouseLeave={handleBlockLeave}
                        className="contents"
                      >
                        <CalendarBookingBlock
                          block={block}
                          topPx={topPx}
                          heightPx={heightPx}
                          onSelect={handleSelect}
                          isDraggable
                          dragTouchAction="pan-y"
                          onResize={handleResize}
                        />
                      </div>
                    </PopoverTrigger>
                    <PopoverContent
                      side="right"
                      align="start"
                      sideOffset={8}
                      className="p-0 border-0 shadow-none bg-transparent w-auto"
                      onMouseEnter={() => {
                        if (hoverTimeout.current) clearTimeout(hoverTimeout.current)
                      }}
                      onMouseLeave={() => setPreviewBlockId(null)}
                      onOpenAutoFocus={(e) => e.preventDefault()}
                    >
                      <CalendarBlockPreview
                        block={block}
                        onConfirm={block.status === 'PENDING' ? () => runQuickAction(confirmMut.mutate, block.id) : undefined}
                        onArrive={block.status === 'CONFIRMED' ? () => runQuickAction(arriveMut.mutate, block.id) : undefined}
                        onComplete={block.status === 'CLIENT_ARRIVED' ? () => runQuickAction(completeMut.mutate, block.id) : undefined}
                        onNoShow={(block.status === 'CONFIRMED' || block.status === 'CLIENT_ARRIVED') ? () => runQuickAction(noShowMut.mutate, block.id) : undefined}
                        onOpenDetail={() => handleOpenDetail(block.id)}
                      />
                    </PopoverContent>
                  </Popover>
                )
              }

              // Mobile: direct click to open detail
              return (
                <CalendarBookingBlock
                  key={block.id}
                  block={block}
                  topPx={topPx}
                  heightPx={heightPx}
                  onSelect={handleSelect}
                  isDraggable
                  dragTouchAction="pan-y"
                  onResize={handleResize}
                />
              )
            })}
            {hiddenCount > 0 && (
              <CalendarOverflowBadge
                hiddenBlocks={blocks.filter(b => b.hidden)}
                topPx={bookingTopPx(blocks.find(b => b.hidden)!.startsAt, gridConfig.startHour, hourHeight, timeZone)}
                onSelect={handleSelect}
              />
            )}
          </CalendarTimeGrid>
        </div>
      </div>

      {/* Floating card following the cursor while dragging */}
      <CalendarDragOverlay activeBlock={active?.block ?? null} heightPx={active?.height ?? 0} />
    </DndContext>
  )
}
