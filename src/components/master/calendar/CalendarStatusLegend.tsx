'use client'

import { cn } from '@/lib/utils'
import type { BookingStatus } from './calendar-utils'

const LEGEND_ITEMS: { status: BookingStatus; label: string; dot: string }[] = [
  { status: 'PENDING', label: 'Ожидает', dot: 'bg-amber-500' },
  { status: 'CONFIRMED', label: 'Подтверждена', dot: 'bg-emerald-500' },
  { status: 'CLIENT_ARRIVED', label: 'На месте', dot: 'bg-primary' },
  { status: 'COMPLETED', label: 'Завершена', dot: 'bg-text-muted' },
  { status: 'CANCELLED', label: 'Отменена', dot: 'bg-red-400' },
]

export function CalendarStatusLegend() {
  return (
    <div className="flex items-center gap-3 overflow-x-auto no-scrollbar">
      {LEGEND_ITEMS.map(({ status, label, dot }) => (
        <div key={status} className="flex items-center gap-1.5 whitespace-nowrap">
          <span className={cn('h-2 w-2 rounded-full shrink-0', dot)} />
          <span className="text-[10px] font-medium text-text-muted">{label}</span>
        </div>
      ))}
    </div>
  )
}
