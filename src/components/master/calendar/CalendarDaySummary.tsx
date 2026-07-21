'use client'

import { useMemo } from 'react'
import { CalendarDays, Banknote, Clock, TrendingUp } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  toCalendarBlock, getDayRange, clipBlockToDay, getWorkingIntervals, computeWorkloadPercent,
  type BookingStatus,
} from './calendar-utils'
import type { Booking } from '@/types/api'

interface CalendarDaySummaryProps {
  readonly date: Date
  readonly bookings: Booking[]
  readonly schedule: { dayOfWeek: string; startTime: string; endTime: string }[]
}

const ACTIVE_STATUSES = new Set<BookingStatus>(['PENDING', 'CONFIRMED', 'CLIENT_ARRIVED'])
const REVENUE_STATUSES = new Set<BookingStatus>(['CONFIRMED', 'CLIENT_ARRIVED', 'COMPLETED'])

export function CalendarDaySummary({ date, bookings, schedule }: CalendarDaySummaryProps) {
  const stats = useMemo(() => {
    const { start, end } = getDayRange(date)
    const dayBookings = bookings
      .map(toCalendarBlock)
      .map(b => clipBlockToDay(b, start, end))
      .filter(b => b !== null)

    const active = dayBookings.filter(b => ACTIVE_STATUSES.has(b.status))
    const total = dayBookings.filter(b => b.status !== 'CANCELLED')

    // Revenue from original bookings (need price)
    const dayBookingIds = new Set(dayBookings.map(b => b.id))
    const revenueBookings = bookings.filter(b =>
      dayBookingIds.has(b.id) && REVENUE_STATUSES.has(b.status as BookingStatus),
    )
    const revenue = revenueBookings.reduce((sum, b) => sum + (b.service?.price ?? 0), 0)

    // Total booked minutes
    const bookedMinutes = active.reduce((sum, b) => {
      const mins = (b.endsAt.getTime() - b.startsAt.getTime()) / 60_000
      return sum + mins
    }, 0)
    const hours = Math.floor(bookedMinutes / 60)
    const mins = Math.round(bookedMinutes % 60)

    // Workload
    const workingIntervals = getWorkingIntervals(schedule, date)
    const workload = computeWorkloadPercent(
      active.map(b => ({ ...b, status: b.status })),
      workingIntervals,
    )

    return { total: total.length, active: active.length, revenue, hours, mins, workload }
  }, [date, bookings, schedule])

  if (stats.total === 0) return null

  return (
    // M8 — three or four stat chips wrap onto a second row on a narrow screen.
    // They are read-only readouts, so nothing is lost by reflowing; a sideways
    // scroller silently cut «Загрузка» off the right edge of a 360px phone.
    <div className="flex flex-wrap items-center gap-2 py-2 px-1">
      <SummaryChip icon={CalendarDays} label="Записи" value={String(stats.active)} sublabel={stats.total > stats.active ? `из ${stats.total}` : undefined} />
      <SummaryChip icon={Banknote} label="Выручка" value={`${stats.revenue.toLocaleString('ru-RU')} ₽`} />
      <SummaryChip icon={Clock} label="Занято" value={stats.hours > 0 ? `${stats.hours}ч ${stats.mins > 0 ? `${stats.mins}м` : ''}` : `${stats.mins}м`} />
      {stats.workload != null && (
        <SummaryChip
          icon={TrendingUp}
          label="Загрузка"
          value={`${stats.workload}%`}
          variant={stats.workload >= 85 ? 'danger' : stats.workload >= 60 ? 'warning' : 'success'}
        />
      )}
    </div>
  )
}

function SummaryChip({
  icon: Icon,
  label,
  value,
  sublabel,
  variant = 'default',
}: {
  icon: React.ElementType
  label: string
  value: string
  sublabel?: string
  variant?: 'default' | 'success' | 'warning' | 'danger'
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-border-rest bg-card px-3 py-2 min-w-fit">
      <div className={cn(
        'flex h-7 w-7 items-center justify-center rounded-lg',
        variant === 'success' && 'bg-state-success/10 text-state-success',
        variant === 'warning' && 'bg-state-warning/10 text-state-warning',
        variant === 'danger' && 'bg-state-error/10 text-state-error',
        variant === 'default' && 'bg-surface-tinted text-primary',
      )}>
        <Icon size={14} />
      </div>
      <div className="min-w-0">
        <p className="text-2xs font-medium text-text-muted leading-none">{label}</p>
        <p className="text-sm font-bold text-foreground leading-tight mt-0.5">
          {value}
          {sublabel && <span className="text-xs font-normal text-text-muted ml-1">{sublabel}</span>}
        </p>
      </div>
    </div>
  )
}
