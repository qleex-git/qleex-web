import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CalendarDayInsights } from '../CalendarDayInsights'
import type { Booking } from '@/types/api'

// Pin "today" to a date different from the one under test → isToday=false, so the
// component renders only the (deterministic) idle-gap chips, no live Now/Next timer.
vi.mock('@/hooks/useToday', () => ({ useToday: () => new Date(2026, 3, 5) }))

const schedule = [{ dayOfWeek: 'SATURDAY', startTime: '09:00', endTime: '18:00' }]

function booking(startH: number, endH: number, status = 'CONFIRMED'): Booking {
  return {
    id: `b-${startH}`, serviceTitle: 'Маникюр', status,
    startsAt: new Date(2026, 3, 4, startH, 0).toISOString(),
    endsAt: new Date(2026, 3, 4, endH, 0).toISOString(),
    client: { name: 'Аня' },
  } as unknown as Booking
}

describe('CalendarDayInsights', () => {
  it('renders idle-gap chips for the free windows around a booking', () => {
    render(<CalendarDayInsights date={new Date(2026, 3, 4)} bookings={[booking(10, 11)]} schedule={schedule} />)
    const chips = screen.getByTestId('idle-gap-chips')
    expect(chips).toBeInTheDocument()
    // 09:00–10:00 and 11:00–18:00 are both free.
    expect(chips.textContent).toContain('09:00–10:00')
    expect(chips.textContent).toContain('11:00–18:00')
  })

  it('ignores cancelled bookings (their time is free again)', () => {
    render(<CalendarDayInsights date={new Date(2026, 3, 4)} bookings={[booking(10, 11, 'CANCELLED')]} schedule={schedule} />)
    // Whole day free → a single 09:00–18:00 chip.
    expect(screen.getByTestId('idle-gap-chips').textContent).toContain('09:00–18:00')
  })

  it('renders nothing when the day is fully booked and not today', () => {
    const { container } = render(
      <CalendarDayInsights date={new Date(2026, 3, 4)} bookings={[booking(9, 18)]} schedule={schedule} />,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('makes gap chips tappable when onFillGap is supplied', async () => {
    const onFillGap = vi.fn()
    const user = userEvent.setup()
    render(
      <CalendarDayInsights
        date={new Date(2026, 3, 4)}
        bookings={[booking(10, 11)]}
        schedule={schedule}
        onFillGap={onFillGap}
      />,
    )
    const buttons = screen.getByTestId('idle-gap-chips').querySelectorAll('button')
    expect(buttons.length).toBe(2)
    await user.click(buttons[0]!)
    expect(onFillGap).toHaveBeenCalledTimes(1)
    // First free window starts at 09:00.
    const arg = onFillGap.mock.calls[0]![0] as Date
    expect(arg.getHours()).toBe(9)
    expect(arg.getMinutes()).toBe(0)
  })
})
