'use client'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface BookingStepDateProps {
  date: string
  minDate: string
  className?: string
  onDateChange: (date: string) => void
  onNext: () => void
}

export function BookingStepDate({ date, minDate, className, onDateChange, onNext }: BookingStepDateProps) {
  return (
    <div key="date" className={cn('space-y-4', className)}>
      <input
        data-testid="booking-date-input"
        type="date"
        value={date}
        min={minDate}
        onChange={(e) => onDateChange(e.target.value)}
        className="w-full rounded-2xl border border-input bg-background px-4 py-3 text-base focus:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      />
      <Button
        data-testid="booking-date-next-btn"
        className="w-full rounded-2xl h-12 font-semibold"
        onClick={onNext}
        disabled={!date}
      >
        Выбрать время
      </Button>
    </div>
  )
}
