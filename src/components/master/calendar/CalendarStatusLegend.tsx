'use client'

import { cn } from '@/lib/utils'
import { getBookingStatusMeta } from '@/features/bookings/statusMeta'
import type { BookingStatus } from './calendar-utils'

// Dot colours document the CALENDAR-BLOCK visual system (STATUS_STYLES left-borders),
// which is intentionally distinct from the booking-status pill palette. Labels come
// from the shared status registry so they can never drift from the source of truth.
const LEGEND_STATUSES: { status: BookingStatus; dot: string }[] = [
  { status: 'PENDING', dot: 'bg-amber-500' },
  { status: 'CONFIRMED', dot: 'bg-emerald-500' },
  { status: 'CLIENT_ARRIVED', dot: 'bg-primary' },
  { status: 'COMPLETED', dot: 'bg-text-muted' },
  { status: 'CANCELLED', dot: 'bg-red-400' },
]

export function CalendarStatusLegend() {
  return (
    <div className="flex items-center gap-3 overflow-x-auto no-scrollbar">
      {LEGEND_STATUSES.map(({ status, dot }) => (
        <div key={status} className="flex items-center gap-1.5 whitespace-nowrap">
          <span className={cn('h-2 w-2 rounded-full shrink-0', dot)} />
          <span className="text-[10px] font-medium text-text-muted">{getBookingStatusMeta(status).shortLabel}</span>
        </div>
      ))}
    </div>
  )
}
