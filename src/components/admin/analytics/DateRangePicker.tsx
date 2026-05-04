'use client'

import { cn } from '@/lib/utils'

type Preset = '7d' | '30d' | '90d' | 'custom'

interface DateRangePickerProps {
  preset: Preset
  setPreset: (p: Preset) => void
  customFrom: string
  customTo: string
  setCustomFrom: (v: string) => void
  setCustomTo: (v: string) => void
}

const presets: { value: Preset; label: string }[] = [
  { value: '7d', label: '7 дней' },
  { value: '30d', label: '30 дней' },
  { value: '90d', label: '90 дней' },
  { value: 'custom', label: 'Период' },
]

// F104: cap "to" at today and "from" at "to" so admins cannot pick
// future dates (backend returns empty timeline silently) or invert
// the range. Browser-side cap; server-side range validation lives
// in `useAnalyticsRevenue` / `useAnalyticsBookings` hooks.
function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

export function DateRangePicker({
  preset,
  setPreset,
  customFrom,
  customTo,
  setCustomFrom,
  setCustomTo,
}: DateRangePickerProps) {
  const today = todayIso()
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex rounded-xl bg-surface-tinted p-1 gap-0.5">
        {presets.map((p) => (
          <button
            key={p.value}
            onClick={() => setPreset(p.value)}
            className={cn(
              'rounded-lg px-3 py-1.5 text-xs font-medium transition-all',
              preset === p.value
                ? 'bg-surface-base text-foreground shadow-sm'
                : 'text-text-muted hover:text-foreground'
            )}
          >
            {p.label}
          </button>
        ))}
      </div>
      {preset === 'custom' && (
        <div className="flex items-center gap-1.5">
          <input
            type="date"
            aria-label="Дата от"
            value={customFrom}
            max={customTo || today}
            onChange={(e) => setCustomFrom(e.target.value)}
            className="rounded-lg border bg-surface-base px-2 py-1.5 text-xs"
          />
          <span className="text-xs text-text-muted">—</span>
          <input
            type="date"
            aria-label="Дата до"
            value={customTo}
            min={customFrom || undefined}
            max={today}
            onChange={(e) => setCustomTo(e.target.value)}
            className="rounded-lg border bg-surface-base px-2 py-1.5 text-xs"
          />
        </div>
      )}
    </div>
  )
}
