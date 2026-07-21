'use client'

import { cn } from '@/lib/utils'
import { getBookingStatusMeta } from '@/features/bookings/statusMeta'
import type { BookingStatus } from './calendar-utils'

// Dot colours document the CALENDAR-BLOCK visual system (STATUS_STYLES left-borders),
// which is intentionally distinct from the booking-status pill palette. Labels come
// from the shared status registry so they can never drift from the source of truth.
const LEGEND_STATUSES: { status: BookingStatus; dot: string }[] = [
  { status: 'PENDING', dot: 'bg-state-warning' },
  { status: 'CONFIRMED', dot: 'bg-state-success' },
  { status: 'CLIENT_ARRIVED', dot: 'bg-primary' },
  { status: 'COMPLETED', dot: 'bg-text-muted' },
  { status: 'CANCELLED', dot: 'bg-state-error' },
]

export function CalendarStatusLegend() {
  return (
    // M8 — five short labels reflow onto a second row instead of scrolling: a
    // scroll container here would hide statuses behind an edge with no affordance
    // and swallow horizontal drags meant for the calendar underneath.
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {LEGEND_STATUSES.map(({ status, dot }) => (
        <div key={status} className="flex items-center gap-1.5 whitespace-nowrap">
          <span className={cn('h-2 w-2 rounded-full shrink-0', dot)} />
          <span className="text-2xs font-medium text-text-muted">{getBookingStatusMeta(status).shortLabel}</span>
        </div>
      ))}
    </div>
  )
}
