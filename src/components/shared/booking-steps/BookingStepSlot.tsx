'use client'

import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

interface Slot {
  startsAt: string
  endsAt: string
}

interface BookingStepSlotProps {
  slots: Slot[] | undefined
  isLoading: boolean
  selectedSlot: Slot | null
  className?: string
  formatTime: (iso: string) => string
  onSelectSlot: (slot: Slot) => void
  onBackToDate: () => void
  // T2.1 — when provided, the no-slots state offers «встать в очередь» (the parent owns the sheet +
  // the flag/auth gate, so this is just a callback). Absent → only the «другую дату» fallback shows.
  onJoinWaitlist?: () => void
}

export function BookingStepSlot({
  slots,
  isLoading,
  selectedSlot,
  className,
  formatTime,
  onSelectSlot,
  onBackToDate,
  onJoinWaitlist,
}: BookingStepSlotProps) {
  return (
    <div key="slot" className={cn('space-y-3', className)}>
      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {Array.from({ length: 9 }).map((_, i) => (
            <Skeleton key={i} className="h-11 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : !slots || slots.length === 0 ? (
        <div data-testid="booking-no-slots" className="flex flex-col items-center py-8">
          <p className="text-text-muted">Нет свободных слотов на этот день</p>
          {onJoinWaitlist && (
            <Button size="sm" className="mt-3" onClick={onJoinWaitlist} data-testid="join-waitlist-btn">
              Встать в очередь
            </Button>
          )}
          <Button variant="ghost" size="sm" className="mt-2" onClick={onBackToDate}>
            Выбрать другую дату
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {slots.map((s) => (
            <button
              key={s.startsAt}
              data-testid="booking-slot-btn"
              onClick={() => onSelectSlot(s)}
              className={cn(
                'rounded-xl border min-h-11 py-2.5 text-sm font-medium transition-colors whitespace-nowrap',
                selectedSlot?.startsAt === s.startsAt
                  ? 'bg-foreground text-white border-foreground'
                  : 'border-border-interactive hover:bg-surface-tinted',
              )}
            >
              {formatTime(s.startsAt)}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
