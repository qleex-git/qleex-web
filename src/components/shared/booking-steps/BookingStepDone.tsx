'use client'

import { FavoritePrompt } from '@/components/shared/FavoritePrompt'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

interface BookingStepDoneProps {
  masterId: string
  className?: string
  onClose: () => void
  onGoToBookings: () => void
}

export function BookingStepDone({ masterId, className, onClose, onGoToBookings }: BookingStepDoneProps) {
  return (
    <div key="done" data-testid="booking-done" className={cn('flex flex-col items-center py-8', className)}>
      {/* Celebration zone — gradient checkmark with decorative blobs */}
      <div className="relative mb-6">
        {/* Decorative ambient glow behind checkmark */}
        <div
          className="absolute -inset-6 rounded-full opacity-20 blur-2xl"
          style={{ background: 'var(--gradient-brand)' }}
        />

        {/* Outer ring — subtle pulsing glow */}
        <div
          className="absolute -inset-3 rounded-full opacity-10"
          style={{
            background: 'var(--gradient-brand)',
            animation: 'pulse 2s ease-in-out infinite',
          }}
        />

        {/* Main checkmark circle */}
        <div
          className="relative flex h-20 w-20 items-center justify-center rounded-full motion-scale-in"
          style={{
            background: 'var(--gradient-brand)',
            boxShadow: '0 8px 32px rgba(var(--raw-violet-rgb), 0.25), 0 4px 12px rgba(var(--raw-gold-rgb), 0.15)',
          }}
        >
          <Check size={36} className="text-white" strokeWidth={3} />
        </div>
      </div>

      {/* Message */}
      <div className="mb-6 text-center">
        <p className="font-display text-2xl font-semibold text-foreground">
          Запись подтверждена!
        </p>
        <p className="mt-2 max-w-xs text-sm leading-relaxed text-text-secondary">
          Мастер получит уведомление. Напоминание придёт автоматически.
        </p>
      </div>

      {/* Favorite prompt */}
      <div className="mb-6 w-full">
        <FavoritePrompt masterId={masterId} />
      </div>

      {/* Buttons */}
      <div className="flex w-full flex-col gap-3">
        <button
          data-testid="booking-done-bookings-btn"
          className="w-full rounded-full bg-foreground py-3.5 text-base font-bold text-white transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98]"
          onClick={onGoToBookings}
        >
          Мои записи
        </button>
        <button
          className="w-full rounded-full border border-border-interactive py-3.5 text-base font-medium text-text-secondary transition-colors hover:border-border-focus hover:bg-surface-tinted"
          onClick={onClose}
        >
          Закрыть
        </button>
      </div>
    </div>
  )
}
