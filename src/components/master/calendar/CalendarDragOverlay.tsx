'use client'

import { DragOverlay } from '@dnd-kit/core'
import { STATUS_STYLES, formatBlockTime, type CalendarBlock } from './calendar-utils'
import { cn } from '@/lib/utils'

interface CalendarDragOverlayProps {
  activeBlock: CalendarBlock | null
  heightPx: number
}

export function CalendarDragOverlay({ activeBlock, heightPx }: CalendarDragOverlayProps) {
  if (!activeBlock) return <DragOverlay dropAnimation={null} />

  const style = STATUS_STYLES[activeBlock.status]
  const timeStr = formatBlockTime(activeBlock.startsAt)
  const endStr = formatBlockTime(activeBlock.endsAt)

  return (
    <DragOverlay dropAnimation={null}>
      <div
        className={cn(
          'rounded-lg border-l-4 px-2 py-1 text-left opacity-80 shadow-elevated pointer-events-none',
          style.border, style.bg,
        )}
        style={{ height: `${heightPx}px`, width: '140px' }}
      >
        <p className="text-[11px] font-semibold leading-tight truncate text-foreground">
          {activeBlock.serviceTitle}
        </p>
        {activeBlock.clientName && (
          <p className="text-[10px] leading-tight truncate text-foreground/60">
            {activeBlock.clientName}
          </p>
        )}
        <p className="text-[10px] leading-tight text-foreground/50">
          {timeStr}–{endStr}
        </p>
      </div>
    </DragOverlay>
  )
}
