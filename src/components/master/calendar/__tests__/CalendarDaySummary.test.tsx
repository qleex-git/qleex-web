import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { CalendarDaySummary } from '../CalendarDaySummary'
import type { Booking } from '@/types/api'

function makeBooking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: 'b1',
    startsAt: '2026-04-13T10:00:00Z',
    endsAt: '2026-04-13T11:00:00Z',
    status: 'CONFIRMED',
    service: { id: 's1', title: 'Маникюр', price: 2000, durationMinutes: 60, active: true },
    clientName: 'Анна',
    masterName: 'Мастер',
    ...overrides,
  } as Booking
}

const SCHEDULE = [
  { dayOfWeek: 'MONDAY', startTime: '09:00', endTime: '18:00' },
]

const DATE_MONDAY = new Date(2026, 3, 13) // Monday

describe('CalendarDaySummary', () => {
  it('returns null when no bookings', () => {
    const { container } = render(
      <CalendarDaySummary date={DATE_MONDAY} bookings={[]} schedule={SCHEDULE} />,
    )
    expect(container.innerHTML).toBe('')
  })

  it('renders booking count chip', () => {
    const bookings = [makeBooking()]
    render(<CalendarDaySummary date={DATE_MONDAY} bookings={bookings} schedule={SCHEDULE} />)
    expect(screen.getByText('Записи')).toBeInTheDocument()
    expect(screen.getByText('1')).toBeInTheDocument()
  })

  it('renders revenue chip with formatted amount', () => {
    const bookings = [makeBooking()]
    render(<CalendarDaySummary date={DATE_MONDAY} bookings={bookings} schedule={SCHEDULE} />)
    expect(screen.getByText('Выручка')).toBeInTheDocument()
    // 2000 formatted as "2 000 ₽" (ru-RU locale may use nbsp)
    expect(screen.getByText(/2[\s\u00a0]?000\s*₽/)).toBeInTheDocument()
  })

  it('renders occupied time chip', () => {
    const bookings = [makeBooking()]
    render(<CalendarDaySummary date={DATE_MONDAY} bookings={bookings} schedule={SCHEDULE} />)
    expect(screen.getByText('Занято')).toBeInTheDocument()
    expect(screen.getByText('1ч')).toBeInTheDocument()
  })

  it('excludes cancelled bookings from count', () => {
    const bookings = [
      makeBooking({ id: 'b1', status: 'CONFIRMED' }),
      makeBooking({ id: 'b2', status: 'CANCELLED' }),
    ]
    render(<CalendarDaySummary date={DATE_MONDAY} bookings={bookings} schedule={SCHEDULE} />)
    // Active = 1 (CONFIRMED), total non-cancelled = 1
    expect(screen.getByText('1')).toBeInTheDocument()
  })

  it('shows sublabel when total > active', () => {
    const bookings = [
      makeBooking({ id: 'b1', status: 'CONFIRMED' }),
      makeBooking({
        id: 'b2',
        status: 'COMPLETED',
        startsAt: '2026-04-13T12:00:00Z',
        endsAt: '2026-04-13T13:00:00Z',
      }),
    ]
    render(<CalendarDaySummary date={DATE_MONDAY} bookings={bookings} schedule={SCHEDULE} />)
    // active (CONFIRMED) = 1, total non-cancelled = 2
    expect(screen.getByText(/из 2/)).toBeInTheDocument()
  })

  // M8 — three or four stat chips must reflow onto a second row on a phone
  // rather than live in a sideways scroller that hides the last chip.
  it('wraps chips instead of scrolling horizontally', () => {
    const { container } = render(
      <CalendarDaySummary date={DATE_MONDAY} bookings={[makeBooking()]} schedule={SCHEDULE} />,
    )
    const root = container.firstElementChild as HTMLElement
    expect(root.className).not.toMatch(/overflow-x-auto/)
    expect(root.className).toMatch(/flex-wrap/)
  })
})
