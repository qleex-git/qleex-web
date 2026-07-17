import type { ComponentPropsWithoutRef } from 'react'
import { cn } from '@/lib/utils'

/**
 * Canonical category / filter pill styling — the single source of truth for the
 * rounded category chips shown across the catalog hero rail, the filter
 * sidebar + drawer, and the homepage category rail.
 *
 * It is fully theme-adaptive: `bg-card` / `border-border-interactive` /
 * `text-text-deep` resolve to the right surface in BOTH light and dark themes
 * (the old CatalogHero rail hardcoded `bg-white/60`, which turned into an ugly
 * light-grey blob in dark mode — that's what this replaces). The active state
 * is the violet-tinted look used for the selected «Все» chip.
 *
 * Pass a `className` to override size per context (twMerge lets later utilities
 * win) — e.g. the homepage rail uses a slightly larger `px-5 text-sm`.
 */
export function categoryChipClass(active: boolean, className?: string): string {
  return cn(
    'whitespace-nowrap rounded-full border px-3.5 py-2.5 text-[13px] font-medium transition-all duration-200',
    active
      ? 'border-border-focus bg-surface-tinted text-primary'
      : 'border-border-interactive bg-card text-text-deep hover:border-border-focus hover:bg-surface-tinted hover:shadow-sm',
    className,
  )
}

interface CategoryChipProps extends ComponentPropsWithoutRef<'button'> {
  /** Selected state — applies the violet-tinted active styling. */
  readonly active?: boolean
}

/** Button-flavoured category chip (toggle / filter). For navigational chips
 * render a `<Link>` with {@link categoryChipClass} instead. */
export function CategoryChip({ active = false, className, type = 'button', ...props }: CategoryChipProps) {
  return <button type={type} aria-pressed={active} className={categoryChipClass(active, className)} {...props} />
}
