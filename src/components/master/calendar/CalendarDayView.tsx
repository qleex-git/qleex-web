'use client'

import { useMemo, useRef, useEffect, useState, useCallback } from 'react'
import { useToday } from '@/hooks/useToday'
import { isSameDay } from 'date-fns'
import {
  Popover, PopoverContent, PopoverTrigger,
} from '@/components/ui/popover'
import { CalendarTimeGrid } from './CalendarTimeGrid'
import { CalendarBookingBlock, CalendarOverflowBadge } from './CalendarBookingBlock'
import { CalendarBlockPreview } from './CalendarBlockPreview'
import {
  toCalendarBlock, resolveOverlaps, computeGridConfig, getDayRange,
  getWorkingIntervals, clipBlockToDay, bookingTopPx, bookingHeightPx,
  countHiddenInCluster, HOUR_HEIGHT_PX, SLOT_SNAP_MINUTES,
  type CalendarBlock,
} from './calendar-utils'
import { useConfirmBooking, useArriveBooking, useCompleteBooking, useNoShow } from '@/hooks/useBookings'
import { useMediaQuery } from '@/hooks/useMediaQuery'

import type { Booking } from '@/types/api'

interface CalendarDayViewProps {
  date: Date
  bookings: Booking[]
  schedule: { dayOfWeek: string; startTime: string; endTime: string }[]
  onSelectBooking: (booking: Booking) => void
  onSlotClick?: (time: Date) => void
}

export function CalendarDayView({ date, bookings, schedule, onSelectBooking, onSlotClick }: CalendarDayViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const didScroll = useRef(false)
  const isDesktop = useMediaQuery('(min-width: 768px)')

  // Hover preview state (desktop only)
  const [previewBlockId, setPreviewBlockId] = useState<string | null>(null)
  const hoverTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Quick action mutations
  const confirmMut = useConfirmBooking()
  const arriveMut = useArriveBooking()
  const completeMut = useCompleteBooking()
  const noShowMut = useNoShow()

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

    const config = computeGridConfig(daySchedule, dayBlocks)
    resolveOverlaps(dayBlocks)
    return { blocks: dayBlocks, gridConfig: config }
  }, [bookings, dayStart, dayEnd, daySchedule])

  const bookingMap = useMemo(
    () => new Map(bookings.map(b => [b.id, b])),
    [bookings],
  )

  // Auto-scroll: to current time (today) or first booking (other days)
  // Don't mark as scrolled if no data yet — retry when bookings arrive
  useEffect(() => {
    if (didScroll.current || !scrollRef.current) return

    const container = scrollRef.current
    let targetPx: number

    if (isToday) {
      const now = new Date()
      const nowMinutes = now.getHours() * 60 + now.getMinutes()
      targetPx = (nowMinutes - gridConfig.startHour * 60) * (HOUR_HEIGHT_PX / 60) - container.clientHeight * 0.4
      didScroll.current = true
    } else if (blocks.length > 0) {
      // Wave 11a — length>0 proves index 0 is defined.
      targetPx = bookingTopPx(blocks[0]!.startsAt, gridConfig.startHour) - HOUR_HEIGHT_PX
      didScroll.current = true
    } else {
      // No bookings loaded yet — don't lock out future scroll attempts
      return
    }

    container.scrollTo({ top: Math.max(0, targetPx), behavior: 'smooth' })
  }, [isToday, blocks, gridConfig.startHour])

  useEffect(() => { didScroll.current = false }, [date])

  const handleSelect = useCallback((block: CalendarBlock) => {
    setPreviewBlockId(null)
    const booking = bookingMap.get(block.id)
    if (booking) onSelectBooking(booking)
  }, [bookingMap, onSelectBooking])

  const handleOpenDetail = useCallback((blockId: string) => {
    setPreviewBlockId(null)
    const booking = bookingMap.get(blockId)
    if (booking) onSelectBooking(booking)
  }, [bookingMap, onSelectBooking])

  // Hover handlers for desktop preview
  const handleBlockHover = useCallback((blockId: string) => {
    if (!isDesktop) return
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
    const totalMinutes = gridConfig.startHour * 60 + (offsetY / HOUR_HEIGHT_PX) * 60
    const snappedMinutes = Math.round(totalMinutes / SLOT_SNAP_MINUTES) * SLOT_SNAP_MINUTES
    const hours = Math.floor(snappedMinutes / 60)
    const minutes = snappedMinutes % 60

    const clickDate = new Date(date)
    clickDate.setHours(hours, minutes, 0, 0)
    onSlotClick(clickDate)
  }, [onSlotClick, gridConfig.startHour, date])

  const hiddenCount = countHiddenInCluster(blocks)

  return (
    <div ref={scrollRef} className="overflow-y-auto flex-1" style={{ scrollBehavior: 'smooth' }}>
      <div className="px-1 pb-8 pt-2">
        <CalendarTimeGrid
          config={gridConfig}
          workingIntervals={workingIntervals}
          showNowLine={isToday}
        >
          {/* Clickable grid background for empty slot creation */}
          {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events */}
          <div
            className="absolute inset-0 cursor-pointer"
            onClick={handleGridClick}
            style={{ zIndex: 0 }}
          />

          {blocks.filter(b => !b.hidden).map(block => {
            const topPx = bookingTopPx(block.startsAt, gridConfig.startHour)
            const heightPx = bookingHeightPx(block.startsAt, block.endsAt)

            // On desktop, wrap in Popover for hover preview
            if (isDesktop) {
              return (
                <Popover
                  key={block.id}
                  open={previewBlockId === block.id}
                  onOpenChange={(open) => {
                    if (!open) setPreviewBlockId(null)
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
                      onConfirm={block.status === 'PENDING' ? () => {
                        confirmMut.mutate(block.id)
                        setPreviewBlockId(null)
                      } : undefined}
                      onArrive={block.status === 'CONFIRMED' ? () => {
                        arriveMut.mutate(block.id)
                        setPreviewBlockId(null)
                      } : undefined}
                      onComplete={block.status === 'CLIENT_ARRIVED' ? () => {
                        completeMut.mutate(block.id)
                        setPreviewBlockId(null)
                      } : undefined}
                      onNoShow={(block.status === 'CONFIRMED' || block.status === 'CLIENT_ARRIVED') ? () => {
                        noShowMut.mutate(block.id)
                        setPreviewBlockId(null)
                      } : undefined}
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
              />
            )
          })}
          {hiddenCount > 0 && (
            <CalendarOverflowBadge
              hiddenBlocks={blocks.filter(b => b.hidden)}
              topPx={bookingTopPx(blocks.find(b => b.hidden)!.startsAt, gridConfig.startHour)}
              onSelect={handleSelect}
            />
          )}
        </CalendarTimeGrid>
      </div>
    </div>
  )
}
