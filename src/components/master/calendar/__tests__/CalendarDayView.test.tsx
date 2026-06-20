import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CalendarDayView } from '../CalendarDayView'
import type { Booking } from '@/types/api'

vi.mock('@/hooks/useMediaQuery', () => ({
  useMediaQuery: () => false, // mobile by default — no popover
}))

vi.mock('@/hooks/useBookings', () => ({
  useConfirmBooking: () => ({ mutate: vi.fn(), isPending: false }),
  useArriveBooking: () => ({ mutate: vi.fn(), isPending: false }),
  useCompleteBooking: () => ({ mutate: vi.fn(), isPending: false }),
  useNoShow: () => ({ mutate: vi.fn(), isPending: false }),
}))

vi.mock('@/hooks/useDeferredMove', () => ({
  useDeferredMove: () => ({ enqueueMove: vi.fn(), undo: vi.fn() }),
}))

// The gesture lib attaches real pointer/touch listeners that don't replay cleanly in
// jsdom (they swallow synthetic clicks). Component tests stub it out; swipe/pinch
// behaviour is trusted to the library + exercised via the page wiring.
vi.mock('@use-gesture/react', () => ({ useGesture: () => undefined }))

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

// Minimal booking fixture
function makeBooking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: 'b1',
    clientId: 'c1',
    masterId: 'm1',
    serviceId: 's1',
    masterName: 'Мастер',
    serviceTitle: 'Маникюр',
    startsAt: '2026-04-04T07:00:00.000Z', // 12:00 Ekb (UTC+5)
    endsAt: '2026-04-04T08:00:00.000Z',
    status: 'CONFIRMED',
    lateCancellation: false,
    createdAt: '2026-01-01T00:00:00Z',
    master: { id: 'm1', displayName: 'Мастер', avatarUrl: undefined, city: 'Екатеринбург', badges: [] },
    service: { id: 's1', title: 'Маникюр', durationMinutes: 60, price: 1500 },
    cancellation: { canCancelFree: true, freeUntil: '2026-04-03T07:00:00Z', message: '' },
    hasReview: false,
    canReview: false,
    canCancel: true,
    canBookAgain: false,
    hasTip: false,
    canTip: false,
    canReschedule: false,
    reschedule: { canRescheduleFree: false, message: '', rescheduleCount: 0, maxReschedules: 3, remainingReschedules: 3 },
    paymentMode: 'FULL_CARD' as const,
    services: [],
    unreadChatCount: 0,
    chatAvailable: false,
    chatWritable: false,
    hasIntakeForm: false,
    intakeResponseSubmitted: false,
    autopayCompleted: false,
    requiresReconfirmation: false,
    bookingNumber: 'Q-00001',
    ...overrides,
  } as Booking
}

const schedule = [
  { dayOfWeek: 'SATURDAY', startTime: '09:00', endTime: '18:00' },
]

describe('CalendarDayView', () => {
  it('renders time labels', () => {
    render(
      <CalendarDayView
        date={new Date(2026, 3, 4)}
        bookings={[]}
        schedule={schedule}
        onSelectBooking={vi.fn()}
      />,
      { wrapper },
    )
    // Default grid 08-22, should have "09:00" label
    expect(screen.getByText('09:00')).toBeInTheDocument()
    expect(screen.getByText('12:00')).toBeInTheDocument()
  })

  it('renders booking blocks', () => {
    const booking = makeBooking({
      startsAt: new Date(2026, 3, 4, 10, 0).toISOString(),
      endsAt: new Date(2026, 3, 4, 11, 0).toISOString(),
    })
    render(
      <CalendarDayView
        date={new Date(2026, 3, 4)}
        bookings={[booking]}
        schedule={schedule}
        onSelectBooking={vi.fn()}
      />,
      { wrapper },
    )
    expect(screen.getByText('Маникюр')).toBeInTheDocument()
  })

  it('calls onSelectBooking when block is clicked', async () => {
    const onSelect = vi.fn()
    const user = userEvent.setup()
    const booking = makeBooking({
      startsAt: new Date(2026, 3, 4, 10, 0).toISOString(),
      endsAt: new Date(2026, 3, 4, 11, 0).toISOString(),
    })

    render(
      <CalendarDayView
        date={new Date(2026, 3, 4)}
        bookings={[booking]}
        schedule={schedule}
        onSelectBooking={onSelect}
      />,
      { wrapper },
    )

    await user.click(screen.getByText('Маникюр'))
    expect(onSelect).toHaveBeenCalledWith(booking)
  })

  it('makes active booking blocks draggable (drag-to-move enabled)', () => {
    const booking = makeBooking({
      startsAt: new Date(2026, 3, 4, 10, 0).toISOString(),
      endsAt: new Date(2026, 3, 4, 11, 0).toISOString(),
    })
    render(
      <CalendarDayView
        date={new Date(2026, 3, 4)}
        bookings={[booking]}
        schedule={schedule}
        onSelectBooking={vi.fn()}
      />,
      { wrapper },
    )
    // @dnd-kit marks a draggable node with aria-roledescription="draggable".
    const block = screen.getByText('Маникюр').closest('button')
    expect(block).toHaveAttribute('aria-roledescription', 'draggable')
  })

  it('does NOT make a completed booking draggable', () => {
    const booking = makeBooking({
      status: 'COMPLETED',
      startsAt: new Date(2026, 3, 4, 10, 0).toISOString(),
      endsAt: new Date(2026, 3, 4, 11, 0).toISOString(),
    })
    render(
      <CalendarDayView
        date={new Date(2026, 3, 4)}
        bookings={[booking]}
        schedule={schedule}
        onSelectBooking={vi.fn()}
      />,
      { wrapper },
    )
    const block = screen.getByText('Маникюр').closest('button')
    expect(block).not.toHaveAttribute('aria-roledescription', 'draggable')
  })

  it('renders empty day without crash', () => {
    render(
      <CalendarDayView
        date={new Date(2026, 3, 4)}
        bookings={[]}
        schedule={schedule}
        onSelectBooking={vi.fn()}
      />,
      { wrapper },
    )
    // Grid should still render time labels
    expect(screen.getByText('10:00')).toBeInTheDocument()
  })

  it('filters bookings for selected day only', () => {
    const todayBooking = makeBooking({
      id: 'today',
      serviceTitle: 'Сегодня',
      startsAt: new Date(2026, 3, 4, 10, 0).toISOString(),
      endsAt: new Date(2026, 3, 4, 11, 0).toISOString(),
    })
    const tomorrowBooking = makeBooking({
      id: 'tomorrow',
      serviceTitle: 'Завтра',
      startsAt: new Date(2026, 3, 5, 10, 0).toISOString(),
      endsAt: new Date(2026, 3, 5, 11, 0).toISOString(),
    })

    render(
      <CalendarDayView
        date={new Date(2026, 3, 4)}
        bookings={[todayBooking, tomorrowBooking]}
        schedule={schedule}
        onSelectBooking={vi.fn()}
      />,
      { wrapper },
    )

    expect(screen.getByText('Сегодня')).toBeInTheDocument()
    expect(screen.queryByText('Завтра')).not.toBeInTheDocument()
  })
})
