'use client'

import { cn } from '@/lib/utils'
import type { CalendarDensity } from './calendar-utils'

const OPTIONS: { value: CalendarDensity; label: string; title: string }[] = [
  { value: 'compact', label: 'S', title: 'Компактно — больше дня на экране' },
  { value: 'normal', label: 'M', title: 'Обычно' },
  { value: 'comfortable', label: 'L', title: 'Просторно' },
]

interface CalendarDensityToggleProps {
  value: CalendarDensity
  onChange: (next: CalendarDensity) => void
}

/** Vertical-density selector for the solo day calendar (B4). Pinch does the same. */
export function CalendarDensityToggle({ value, onChange }: CalendarDensityToggleProps) {
  return (
    <div
      className="inline-flex items-center rounded-full bg-surface-tinted p-0.5"
      role="group"
      aria-label="Плотность календаря"
    >
      {OPTIONS.map((opt) => {
        const active = value === opt.value
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            aria-pressed={active}
            title={opt.title}
            aria-label={opt.title}
            className={cn(
              'h-6 w-6 rounded-full text-[11px] font-bold transition-colors',
              'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
              active ? 'bg-white text-primary shadow-sm' : 'text-text-muted hover:text-foreground',
            )}
          >
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}
