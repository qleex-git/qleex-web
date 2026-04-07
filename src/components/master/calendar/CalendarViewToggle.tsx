'use client'

import { cn } from '@/lib/utils'

export type CalendarView = 'day' | 'week'

interface CalendarViewToggleProps {
  view: CalendarView
  onViewChange: (v: CalendarView) => void
}

export function CalendarViewToggle({ view, onViewChange }: CalendarViewToggleProps) {
  return (
    <div className="flex rounded-xl bg-surface-tinted p-1">
      <button
        onClick={() => onViewChange('day')}
        className={cn(
          'rounded-lg px-4 py-1.5 text-[13px] font-medium transition-all',
          view === 'day' ? 'bg-white text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
        )}
      >
        День
      </button>
      <button
        onClick={() => onViewChange('week')}
        className={cn(
          'hidden md:inline-flex rounded-lg px-4 py-1.5 text-[13px] font-medium transition-all',
          view === 'week' ? 'bg-white text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
        )}
      >
        Неделя
      </button>
    </div>
  )
}
