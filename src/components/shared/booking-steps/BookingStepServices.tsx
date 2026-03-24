'use client'

import { Clock } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { MasterService } from '@/types/api'

interface BookingStepServicesProps {
  services: MasterService[]
  selectedServiceId?: string
  serviceUnavailable: boolean
  className?: string
  onSelectService: (service: MasterService) => void
}

export function BookingStepServices({
  services,
  selectedServiceId,
  serviceUnavailable,
  className,
  onSelectService,
}: BookingStepServicesProps) {
  return (
    <div className={cn('space-y-2', className)}>
      {serviceUnavailable && (
        <p data-testid="rebook-unavailable" className="text-sm text-amber-600 bg-amber-50 dark:bg-amber-950/30 rounded-xl px-3 py-2 mb-2">
          Услуга больше недоступна. Выберите другую.
        </p>
      )}
      {services.map((s) => (
        <button
          key={s.id}
          data-testid={`booking-service-${s.id}`}
          onClick={() => onSelectService(s)}
          className={cn(
            'w-full text-left rounded-2xl border p-4 transition-all',
            selectedServiceId === s.id
              ? 'border-primary bg-primary/5'
              : 'hover:border-primary/40 hover:bg-muted/50',
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-medium">{s.title}</p>
            </div>
            <div className="text-right shrink-0">
              {s.variants && s.variants.length > 0 ? (
                <p className="text-sm font-semibold text-primary">от {Math.min(...s.variants.map(v => v.price))} &#8381;</p>
              ) : s.price > 0 ? (
                <p className="text-sm font-semibold text-primary">{s.price} &#8381;</p>
              ) : null}
              <p className="text-xs text-muted-foreground flex items-center gap-1 justify-end mt-0.5">
                <Clock size={11} />
                {s.durationMinutes} мин
              </p>
            </div>
          </div>
        </button>
      ))}
    </div>
  )
}
