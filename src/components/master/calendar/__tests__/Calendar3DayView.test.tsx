import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('../CalendarTimeGrid', () => ({
  CalendarTimeGrid: ({ children, columns, columnHeaders }: { children: React.ReactNode; columns: number; columnHeaders?: { day: string; num: string }[] }) =>
    React.createElement('div', { 'data-testid': 'time-grid', 'data-columns': columns },
      columnHeaders?.map(h => React.createElement('span', { key: h.num }, `${h.day} ${h.num}`)),
      children,
    ),
}))

vi.mock('../CalendarBookingBlock', () => ({
  CalendarBookingBlock: ({ block }: { block: { serviceTitle: string } }) =>
    React.createElement('div', { 'data-testid': 'booking-block' }, block.serviceTitle),
}))

import { Calendar3DayView } from '../Calendar3DayView'

const schedule = [{ dayOfWeek: 'MONDAY', startTime: '09:00', endTime: '18:00' }]

describe('Calendar3DayView', () => {
  it('renders 3-column time grid', () => {
    render(<Calendar3DayView date={new Date('2025-06-09T12:00:00Z')} bookings={[]} schedule={schedule} onSelectBooking={vi.fn()} />)
    expect(screen.getByTestId('time-grid')).toHaveAttribute('data-columns', '3')
  })

  it('renders column headers for 3 days', () => {
    render(<Calendar3DayView date={new Date('2025-06-09T12:00:00Z')} bookings={[]} schedule={schedule} onSelectBooking={vi.fn()} />)
    // 3 days of headers
    const grid = screen.getByTestId('time-grid')
    expect(grid.querySelectorAll('span').length).toBe(3)
  })

  it('renders with bookings without crashing', () => {
    const bookings = [{
      id: 'b1', status: 'CONFIRMED', startsAt: '2025-06-09T10:00:00Z', endsAt: '2025-06-09T11:00:00Z',
      service: { id: 's1', title: 'Стрижка', price: 1500, durationMinutes: 60 },
      masterName: 'Анна', serviceTitle: 'Стрижка',
    }]
    const { container } = render(<Calendar3DayView date={new Date('2025-06-09T12:00:00Z')} bookings={bookings as never} schedule={schedule} onSelectBooking={vi.fn()} />)
    expect(container.firstChild).toBeTruthy()
  })

  it('renders empty grid when no bookings', () => {
    render(<Calendar3DayView date={new Date('2025-06-09T12:00:00Z')} bookings={[]} schedule={schedule} onSelectBooking={vi.fn()} />)
    expect(screen.queryAllByTestId('booking-block')).toHaveLength(0)
  })
})
