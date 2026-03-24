'use client'

import { Button } from '@/components/ui/button'
import { FavoritePrompt } from '@/components/shared/FavoritePrompt'
import { CheckCircle2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface BookingStepDoneProps {
  masterId: string
  className?: string
  onClose: () => void
  onGoToBookings: () => void
}

export function BookingStepDone({ masterId, className, onClose, onGoToBookings }: BookingStepDoneProps) {
  return (
    <div key="done" data-testid="booking-done" className={cn('flex flex-col items-center py-8 gap-4', className)}>
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
        <CheckCircle2 size={32} className="text-primary" />
      </div>
      <div className="text-center">
        <p className="text-lg font-bold">Запись создана!</p>
        <p className="text-sm text-muted-foreground mt-1">
          Мастер получит уведомление и подтвердит запись
        </p>
      </div>
      <FavoritePrompt masterId={masterId} />
      <div className="flex gap-2 w-full">
        <Button variant="outline" className="flex-1 rounded-2xl" onClick={onClose}>
          Закрыть
        </Button>
        <Button data-testid="booking-done-bookings-btn" className="flex-1 rounded-2xl" onClick={onGoToBookings}>
          Мои записи
        </Button>
      </div>
    </div>
  )
}
