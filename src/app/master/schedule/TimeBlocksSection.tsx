'use client'

import { useRef } from 'react'
import { Clock, Plus } from 'lucide-react'
import { Section } from '@/components/master/MasterForm'
import { GridEdgeHint, useSyncedGridScroll } from '@/components/master/calendar/gridScroll'
import { cn } from '@/lib/utils'
import { WEEKDAY_HEADERS, formatDate, formatWeekday, formatBlockTime, leadingBlanks } from './schedule-utils'
import type { TimeBlock } from '@/types/api'

interface TimeBlocksSectionProps {
  timeBlocks: TimeBlock[]
  calendarDays: string[]
  onOpenSheet: (date: string) => void
}

function blockDate(iso: string): string {
  return iso.slice(0, 10)
}

export function TimeBlocksSection({
  timeBlocks, calendarDays, onOpenSheet,
}: TimeBlocksSectionProps) {
  const blocksByDate = new Map<string, TimeBlock[]>()
  for (const block of timeBlocks) {
    const date = blockDate(block.startsAt)
    const list = blocksByDate.get(date) ?? []
    list.push(block)
    blocksByDate.set(date, list)
  }

  const gridRef = useRef<HTMLDivElement | null>(null)
  const { headerRef, onBodyScroll, canScrollX, scrollRegionProps } = useSyncedGridScroll(
    gridRef,
    'Сетка блокировки времени',
  )

  // The window starts on whatever weekday «сегодня» happens to be, so the cells
  // are padded into weekday columns. That alignment is what earns the compact
  // cell: the header says «Пн…Вс», so the cell itself only carries a day number.
  const blanks = calendarDays[0] ? leadingBlanks(calendarDays[0]) : 0

  return (
    <Section title="Блокировка времени" description="Заблокируйте конкретные часы, когда вы недоступны">
      {/*
        Sizing — the same measured answer as ExceptionCalendar. At 360 px a
        Section leaves 288 px, i.e. 37.7 px per column at `gap-1`; `min-w-[336px]`
        therefore overflowed for real (336 > 296) and did it invisibly — no edge
        affordance, no tab stop. Reclaiming the Section gutter returns 32 px →
        320 px = 7 × 44 + 6 × 2 exactly, so the grid now fits genuine tap targets
        at 360 px with nothing to scroll; below ~352 px the residual scroll is
        visible and keyboard-reachable, and only while it actually overflows.
        The old «11 июн» label needed ~42 px and could not survive a 44 px cell —
        a day number (~16 px) and a «14:30» block chip (~25 px at text-2xs) do.
      */}
      <div className="relative">
        <div ref={headerRef} className="overflow-hidden -mx-4 px-4 sm:mx-0 sm:px-0">
          <div data-testid="time-blocks-weekdays" className="grid grid-cols-7 gap-0.5 min-w-[320px] pb-1">
            {WEEKDAY_HEADERS.map((w) => (
              <span key={w} className="text-center text-2xs font-medium text-muted-foreground">{w}</span>
            ))}
          </div>
        </div>

        <div
          ref={gridRef}
          data-testid="time-blocks-scroller"
          onScroll={onBodyScroll}
          className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0"
          {...scrollRegionProps}
        >
          <div data-testid="time-blocks-grid" className="grid grid-cols-7 gap-0.5 min-w-[320px]">
            {Array.from({ length: blanks }, (_, i) => (
              <span key={`blank-${i}`} data-testid="time-blocks-spacer" aria-hidden />
            ))}
            {calendarDays.map((dateStr) => {
              const blocks = blocksByDate.get(dateStr)
              const hasBlocks = blocks && blocks.length > 0

              return (
                <button
                  key={`block-${dateStr}`}
                  data-testid={`time-blocks-day-${dateStr}`}
                  onClick={() => onOpenSheet(dateStr)}
                  // The visual label is the day number; the full date stays in the
                  // accessible name so nothing is lost by the compaction.
                  aria-label={
                    hasBlocks
                      ? `${formatDate(dateStr)}, ${formatWeekday(dateStr)} — блокировок: ${blocks.length}`
                      : `${formatDate(dateStr)}, ${formatWeekday(dateStr)} — добавить блокировку`
                  }
                  className={cn(
                    'flex flex-col items-center rounded-xl p-1 text-xs border transition-colors min-h-[52px]',
                    hasBlocks
                      ? 'border-state-warning/40 bg-state-warning/10 hover:bg-state-warning/15'
                      : 'border-transparent hover:bg-surface-tinted',
                  )}
                >
                  <span className="font-medium text-foreground">{Number(dateStr.slice(8))}</span>

                  {hasBlocks && (
                    <div className="mt-1 w-full space-y-0.5">
                      {blocks.map((block) => (
                        <div key={block.id} className="flex items-center gap-0.5 rounded-md bg-state-warning/15 px-0.5 py-px">
                          <Clock size={8} className="shrink-0 text-state-warning/60 hidden sm:block" />
                          <span className="flex-1 truncate text-2xs font-medium text-state-warning">
                            {formatBlockTime(block.startsAt)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {!hasBlocks && (
                    <Plus size={12} className="mt-0.5 text-muted-foreground/20" />
                  )}
                </button>
              )
            })}
          </div>
        </div>
        {canScrollX && (
          <GridEdgeHint testId="time-blocks-edge" descriptionId={scrollRegionProps['aria-describedby']} />
        )}
      </div>
    </Section>
  )
}
