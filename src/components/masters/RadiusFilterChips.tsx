'use client'

import { cn } from '@/lib/utils'
import { MapPin } from 'lucide-react'

/**
 * Radius filter chip row (Yandex-Eda / 2GIS pattern): «Рядом» + a set of
 * radius presets. PRESENTATIONAL only — the catalog page owns the URL / filter
 * state and the geo-permission flow; this component just reflects the active
 * radius and reports a user's pick.
 *
 * «Рядом» (value `null`) is the "no radius cap" reset; the numbered chips pin a
 * radius in kilometres.
 */

interface RadiusOption {
  /** `null` = «Рядом» (reset radius cap), a number = km radius. */
  readonly value: number | null
  readonly label: string
}

const OPTIONS: readonly RadiusOption[] = [
  { value: null, label: 'Рядом' },
  { value: 1, label: '1 км' },
  { value: 3, label: '3 км' },
  { value: 5, label: '5 км' },
  { value: 10, label: '10 км' },
]

interface RadiusFilterChipsProps {
  /** Currently applied radius in km, or `null` for «Рядом». */
  readonly activeRadiusKm: number | null
  readonly onSelect: (radiusKm: number | null) => void
  readonly disabled?: boolean
  readonly className?: string
}

export function RadiusFilterChips({ activeRadiusKm, onSelect, disabled, className }: RadiusFilterChipsProps) {
  return (
    <div
      data-testid="radius-chips"
      role="group"
      aria-label="Радиус поиска"
      className={cn('flex gap-2 overflow-x-auto scrollbar-none', className)}
    >
      {OPTIONS.map((opt) => {
        const active = opt.value === activeRadiusKm
        return (
          <button
            key={String(opt.value)}
            type="button"
            data-testid={`radius-chip-${opt.value}`}
            aria-pressed={active}
            disabled={disabled}
            onClick={() => onSelect(opt.value)}
            className={cn(
              'inline-flex min-h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-4 text-xs font-medium transition-colors',
              active
                ? 'bg-primary text-white'
                : 'border border-border-rest bg-card text-text-secondary hover:bg-surface-tinted',
              disabled && 'cursor-not-allowed opacity-50',
            )}
          >
            {opt.value === null && <MapPin size={12} className="shrink-0" />}
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}
