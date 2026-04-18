'use client'

import { Search, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface SearchThisAreaBannerProps {
  /** When true, render the banner. Parent computes this from "bbox has
   *  drifted meaningfully since last fetch". */
  visible: boolean
  onClick: () => void
  loading?: boolean
  /** Optional count to tease the fetch ("12 в этой области"). */
  count?: number
  className?: string
}

/**
 * Yandex Maps-style "Искать в этой области" sticky pill. Renders only
 * when the parent says the viewport has moved far enough to warrant a
 * re-fetch — never auto-refetches on every pan/zoom (burns DaData quota
 * + spams the backend). One explicit click → one fetch.
 *
 * Positioning is absolute to its nearest positioned parent — slot it
 * inside the map container with `relative` on the wrapper.
 *
 * Accessibility: `role="button"` semantics via native `<button>`;
 * disabled state while loading so rapid clicks don't stack.
 */
export function SearchThisAreaBanner({
  visible,
  onClick,
  loading = false,
  count,
  className,
}: SearchThisAreaBannerProps) {
  if (!visible) return null

  return (
    <div
      className={cn(
        'pointer-events-none absolute inset-x-0 bottom-4 z-20 flex justify-center px-4',
        className,
      )}
    >
      <button
        type="button"
        onClick={onClick}
        disabled={loading}
        className={cn(
          'pointer-events-auto inline-flex items-center gap-2 rounded-full border border-border-rest bg-white px-4 py-2 text-[13px] font-medium text-foreground shadow-[var(--shadow-elevated)] transition-all',
          'hover:bg-surface-tinted active:scale-[0.98] disabled:opacity-60',
          // Respect reduced-motion — we already avoid long transitions.
          '[@media(prefers-reduced-motion:reduce)]:active:scale-100',
        )}
      >
        {loading ? (
          <Loader2 size={14} className="animate-spin" aria-hidden="true" />
        ) : (
          <Search size={14} className="shrink-0" aria-hidden="true" />
        )}
        Искать в этой области
        {count != null && count > 0 && (
          <span className="ml-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
            {count}
          </span>
        )}
      </button>
    </div>
  )
}
