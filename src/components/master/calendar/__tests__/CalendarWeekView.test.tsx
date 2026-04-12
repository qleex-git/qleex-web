import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('../CalendarTimeGrid', () => ({
  CalendarTimeGrid: ({ children, columns }: { children: React.ReactNode; columns: number }) =>
    React.createElement('div', { 'data-testid': 'time-grid', 'data-columns': columns }, children),
}))

vi.mock('../CalendarBookingBlock', () => ({
  CalendarBookingBlock: ({ block }: { block: { serviceTitle: string } }) =>
    React.createElement('div', { 'data-testid': 'booking-block' }, block.serviceTitle),
}))

import { CalendarWeekView } from '../CalendarWeekView'

const schedule = [{ dayOfWeek: 'MONDAY', startTime: '09:00', endTime: '18:00' }]

describe('CalendarWeekView', () => {
  it('renders 7-column time grid', () => {
    render(<CalendarWeekView date={new Date('2025-06-09T12:00:00Z')} bookings={[]} schedule={schedule} onSelectBooking={vi.fn()} />)
    expect(screen.getByTestId('time-grid')).toHaveAttribute('data-columns', '7')
  })

  it('renders with bookings without crashing', () => {
    const bookings = [{
      id: 'b1', status: 'CONFIRMED', startsAt: '2025-06-09T10:00:00Z', endsAt: '2025-06-09T11:00:00Z',
      service: { id: 's1', title: 'Окрашивание', price: 3000, durationMinutes: 120 },
      masterName: 'Вера', serviceTitle: 'Окрашивание',
    }]
    const { container } = render(<CalendarWeekView date={new Date('2025-06-09T12:00:00Z')} bookings={bookings as never} schedule={schedule} onSelectBooking={vi.fn()} />)
    expect(container.firstChild).toBeTruthy()
  })

  it('renders empty grid when no bookings', () => {
    render(<CalendarWeekView date={new Date('2025-06-09T12:00:00Z')} bookings={[]} schedule={schedule} onSelectBooking={vi.fn()} />)
    expect(screen.queryAllByTestId('booking-block')).toHaveLength(0)
  })
})
