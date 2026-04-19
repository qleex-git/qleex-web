import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { SwipeableBookingCard } from '../SwipeableBookingCard'
import type { Booking } from '@/types/api'

// Mock swipe action hook
let mockSwipeState = { swiping: false, offset: 0, triggered: false, revealed: false }
const mockClose = vi.fn()
vi.mock('@/hooks/useSwipeAction', () => ({
  useSwipeAction: () => ({ ...mockSwipeState, close: mockClose }),
}))

vi.mock('@/components/shared/MotionProvider', () => ({
  useMotion: () => ({ motionOK: true, reduced: false, slowConnection: false }),
}))
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))

// Mock BookingCard to inspect what's passed
vi.mock('@/components/shared/BookingCard', () => ({
  BookingCard: ({ booking, role }: { booking: { id: string; masterName: string }; role: string }) => (
    <div data-testid={`booking-card-${booking.id}`}>
      {booking.masterName} ({role})
    </div>
  ),
}))

const makeBooking = (overrides = {}): Booking => ({
  id: 'b1',
  clientId: 'c1',
  masterId: 'm1',
  masterName: 'Test Master',
  masterProfileId: 'm1',
  serviceId: 's1',
  serviceTitle: 'Haircut',
  startsAt: '2026-03-10T10:00:00Z',
  endsAt: '2026-03-10T11:00:00Z',
  status: 'PENDING' as const,
  price: 1000,
  createdAt: '2026-03-01T10:00:00Z',
  lateCancellation: false,
  master: { id: 'm1', displayName: 'Master', badges: [], precisionLevel: 'NONE', timezone: 'Europe/Moscow' },
  service: { id: 's1', title: 'Haircut', durationMinutes: 60, price: 2000 },
  cancellation: { canCancelFree: false, freeUntil: undefined, message: '' },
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
  overdue: false,
  ...overrides,
}) as unknown as Booking

describe('SwipeableBookingCard', () => {
  const onCancel = vi.fn()

  beforeEach(() => {
    mockSwipeState = { swiping: false, offset: 0, triggered: false, revealed: false }
    mockClose.mockClear()
    onCancel.mockClear()
  })

  it('renders BookingCard content', () => {
    render(
      <SwipeableBookingCard booking={makeBooking()} onCancel={onCancel} />,
    )
    expect(screen.getByTestId('booking-card-b1')).toBeInTheDocument()
    expect(screen.getByText(/Test Master/)).toBeInTheDocument()
  })

  it('has red zone in DOM', () => {
    const { container } = render(
      <SwipeableBookingCard booking={makeBooking()} onCancel={onCancel} />,
    )
    const redZone = container.querySelector('.bg-state-error')
    expect(redZone).toBeInTheDocument()
  })

  it('no swipe zone for COMPLETED status', () => {
    render(
      <SwipeableBookingCard
        booking={makeBooking({ status: 'COMPLETED' })}
        onCancel={onCancel}
      />,
    )
    // sr-only hint should not be present for non-cancellable
    expect(screen.queryByText('Свайпните влево для отмены')).toBeNull()
  })

  it('cancel button stays (fallback) in red zone', () => {
    render(
      <SwipeableBookingCard booking={makeBooking()} onCancel={onCancel} />,
    )
    expect(screen.getByLabelText('Отменить запись')).toBeInTheDocument()
  })

  it('sr-only aria description for cancellable bookings', () => {
    render(
      <SwipeableBookingCard booking={makeBooking()} onCancel={onCancel} />,
    )
    expect(screen.getByText('Свайпните влево для отмены')).toBeInTheDocument()
  })

  it('cancel button tabIndex=-1 when not revealed', () => {
    mockSwipeState = { swiping: false, offset: 0, triggered: false, revealed: false }
    render(
      <SwipeableBookingCard booking={makeBooking()} onCancel={onCancel} />,
    )
    const btn = screen.getByLabelText('Отменить запись')
    expect(btn.tabIndex).toBe(-1)
  })

  it('swipe disabled when cancelPending=true', () => {
    render(
      <SwipeableBookingCard
        booking={makeBooking()}
        onCancel={onCancel}
        cancelPending
      />,
    )
    // Should not have the swipe hint since swipe is disabled
    expect(screen.queryByText('Свайпните влево для отмены')).toBeNull()
  })
})
