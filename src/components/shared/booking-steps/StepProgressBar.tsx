'use client'

import { cn } from '@/lib/utils'

/**
 * Booking progress bar (step indicator) — shared by the master flow
 * (`BookingSheet`) and the salon flow (`SalonBookingSheet`).
 *
 * The consumer passes the ORDERED list of steps the user will actually traverse
 * for THIS booking, plus the current step. Fill = (index of current + 1) /
 * steps.length. Because the order is supplied per-render, conditional steps —
 * a preselected service that skips the picker, or a variant-less service that
 * never shows the variant step — are correctly reflected in the denominator.
 *
 * Previous defect (fixed order `['variant','date','confirm','done']`):
 *  - `'service'` was absent, so the first step of an un-preselected flow computed
 *    `indexOf === -1 → 0%` — an empty bar while the user was actively on step 1.
 *  - `'variant'` was always counted even when the chosen service had no variants,
 *    so the common (variant-less) booking OPENED at 50% on the date step instead
 *    of ~33% and then jumped 50→75→100, never showing the first third.
 *
 * A `currentStep` not present in `steps` falls back to the final position
 * (a full bar) rather than an empty one, so progress never visually regresses
 * mid-flow.
 */
export function StepProgressBar<T extends string>({
  steps,
  currentStep,
  className,
}: {
  readonly steps: readonly T[]
  readonly currentStep: T
  readonly className?: string
}) {
  const idx = steps.indexOf(currentStep)
  const position = idx >= 0 ? idx + 1 : steps.length
  const progress = steps.length > 0 ? (position / steps.length) * 100 : 0

  return (
    <div className={cn('mb-3 h-1 w-full overflow-hidden rounded-full bg-surface-tinted', className)}>
      <div
        role="progressbar"
        aria-label="Прогресс записи"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress)}
        className="h-full rounded-full transition-all duration-300 ease-out"
        style={{ width: `${progress}%`, background: 'var(--gradient-brand)' }}
      />
    </div>
  )
}
