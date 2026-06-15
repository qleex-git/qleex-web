'use client'

import { cn } from '@/lib/utils'

/* ── Types ────────────────────────────────────────────────────────── */

interface StickyBookingBarProps {
  readonly visible: boolean
  readonly minPrice?: number
  readonly label?: string
  readonly disabled?: boolean
  readonly onBook: () => void
}

/* ── Component ────────────────────────────────────────────────────── */

export function StickyBookingBar({ visible, minPrice, label, disabled, onBook }: StickyBookingBarProps) {
  return (
    <div
      className={cn(
        'pointer-events-none fixed inset-x-0 z-40 flex justify-center px-5 transition-all duration-500',
        visible
          ? 'translate-y-0 opacity-100'
          : 'translate-y-4 opacity-0',
      )}
      style={{ bottom: 'calc(var(--bottom-nav-h) + var(--sai-bottom) + 0.75rem)' }}
    >
      <button
        data-testid="sticky-booking-btn"
        onClick={onBook}
        disabled={disabled}
        className={cn(
          'pointer-events-auto w-full max-w-lg rounded-full bg-primary py-4 text-[15px] font-bold text-white',
          'transition-all duration-300',
          'hover:scale-[1.02] hover:shadow-[var(--shadow-glow-violet)]',
          'active:scale-[0.98]',
          // White ring + primary offset reads crisply on the violet button
          // (a violet ring-ring would be low-contrast here).
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-primary',
          'disabled:cursor-not-allowed disabled:opacity-50',
        )}
        style={{
          boxShadow: visible
            ? '0 -2px 16px rgba(var(--raw-violet-rgb), 0.15), 0 4px 20px rgba(0, 0, 0, 0.1)'
            : undefined,
        }}
      >
        {label
          ? label
          : minPrice
            ? `от ${minPrice.toLocaleString('ru-RU')} ₽ · Записаться`
            : 'Записаться'}
      </button>
    </div>
  )
}
