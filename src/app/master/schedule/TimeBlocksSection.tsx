import { Clock, Plus } from 'lucide-react'
import { Section } from '@/components/master/MasterForm'
import { cn } from '@/lib/utils'
import { formatDate, formatWeekday, formatBlockTime } from './schedule-utils'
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

  return (
    <Section title="Блокировка времени" description="Заблокируйте конкретные часы, когда вы недоступны">
      {/* Horizontal-scroll escape hatch at narrow widths — same pattern as
          ExceptionCalendar. A 7-column grid cannot fit both a readable block
          label and a ≥44×52 px touch target inside a 320 px viewport, so we
          preserve both by letting the row scroll horizontally on mobile. */}
      <div className="overflow-x-auto -mx-1 px-1 sm:overflow-visible sm:mx-0 sm:px-0">
        <div className="grid grid-cols-7 gap-1 min-w-[336px]">
          {calendarDays.map((dateStr) => {
            const blocks = blocksByDate.get(dateStr)
            const hasBlocks = blocks && blocks.length > 0

            return (
              <button
                key={`block-${dateStr}`}
                onClick={() => onOpenSheet(dateStr)}
                className={cn(
                  'flex flex-col items-center rounded-xl p-1 sm:p-1.5 text-xs sm:text-xs border transition-colors min-h-[52px]',
                  hasBlocks
                    ? 'border-state-warning/40 bg-state-warning/10 hover:bg-state-warning/15'
                    : 'border-transparent hover:bg-surface-tinted',
                )}
              >
                <span className="font-medium text-foreground">{formatDate(dateStr)}</span>
                <span className="hidden sm:inline text-2xs text-muted-foreground">{formatWeekday(dateStr)}</span>

                {hasBlocks && (
                  <div className="mt-1 w-full space-y-0.5">
                    {blocks.map((block) => (
                      <div key={block.id} className="flex items-center gap-0.5 rounded-md bg-state-warning/15 px-0.5 py-px">
                        <Clock size={8} className="shrink-0 text-state-warning/60 hidden sm:block" />
                        <span className="flex-1 truncate text-2xs sm:text-xs font-medium text-state-warning">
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
    </Section>
  )
}
