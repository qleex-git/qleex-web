'use client'

import { cn } from '@/lib/utils'

export type CalendarView = 'day' | '3day' | 'week'

interface CalendarViewToggleProps {
  view: CalendarView
  onViewChange: (v: CalendarView) => void
  hide3Day?: boolean
}

const VIEWS: { value: CalendarView; label: string; hideOnMobile?: boolean }[] = [
  { value: 'day', label: 'День' },
  { value: '3day', label: '3 дня' },
  { value: 'week', label: 'Неделя', hideOnMobile: true },
]

export function CalendarViewToggle({ view, onViewChange, hide3Day }: CalendarViewToggleProps) {
  return (
    <div className="flex rounded-xl bg-surface-tinted p-0.5">
      {VIEWS.map(({ value, label, hideOnMobile }) => {
        if (value === '3day' && hide3Day) return null
        return (
          <button
            key={value}
            onClick={() => onViewChange(value)}
            className={cn(
              'rounded-lg px-3.5 py-1.5 text-[12px] font-semibold transition-all',
              hideOnMobile && 'hidden md:inline-flex',
              view === value
                ? 'bg-white text-foreground shadow-sm'
                : 'text-text-muted hover:text-foreground',
            )}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}
