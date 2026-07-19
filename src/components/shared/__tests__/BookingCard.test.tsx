import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { Booking } from '@/types/api'

// Controllable payments flag — defaults ON so legacy assertions hold; the
// Offline-Settlement case below flips it OFF and resets in afterEach.
const payments = vi.hoisted(() => ({ on: true }))
vi.mock('@/lib/payments-enabled', () => ({ isPaymentsEnabled: () => payments.on }))

afterEach(() => {
  payments.on = true
})

vi.mock('@/hooks/useBookings', () => ({
  useCancelBooking: () => ({
    mutate: vi.fn(),
    isPending: false,
  }),
}))

const mockRedirectToPayment = vi.fn()

vi.mock('@/hooks/usePayment', () => ({
  usePayment: () => ({
    state: 'idle',
    redirectToPayment: mockRedirectToPayment,
  }),
  isAllowedPaymentUrl: (url: string) => url.startsWith('https://securepay.tinkoff.ru'),
}))

vi.mock('@/hooks/useMediaQuery', () => ({
  useMediaQuery: () => false,
}))

vi.mock('@/lib/focus', () => ({
  restoreFocus: vi.fn(),
}))

vi.mock('@/lib/analytics', () => ({
  track: vi.fn(),
}))

import { BookingCard } from '../BookingCard'

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient()
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const baseBooking: Booking = {
  id: 'b1',
  masterId: 'm1',
  masterName: 'Анна Иванова',
  clientId: 'c1-long-id-here',
  serviceId: 's1',
  serviceTitle: 'Маникюр',
  startsAt: '2099-03-15T10:00:00Z',
  endsAt: '2099-03-15T11:00:00Z',
  status: 'PENDING',
  source: 'DIRECT',
  lateCancellation: false,
  createdAt: '2024-01-01T00:00:00Z',
  master: { id: 'm1', displayName: 'Анна Иванова', avatarUrl: undefined, city: 'Москва', badges: [], precisionLevel: 'NONE', timezone: 'Europe/Moscow' },
  service: { id: 's1', title: 'Маникюр', durationMinutes: 60, price: 2000 },
  cancellation: { canCancelFree: true, freeUntil: '2099-03-14T10:00:00Z', message: 'Бесплатная отмена до 14.03 10:00' },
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
}

describe('BookingCard', () => {
  it('renders master name for CLIENT role', () => {
    render(<BookingCard booking={baseBooking} />, { wrapper })
    expect(screen.getByText('Анна Иванова')).toBeInTheDocument()
  })

  it('renders fallback "Клиент" for MASTER role without client data', () => {
    render(<BookingCard booking={baseBooking} userRole="MASTER" />, { wrapper })
    expect(screen.getByText('Клиент')).toBeInTheDocument()
  })

  it('renders service title', () => {
    render(<BookingCard booking={baseBooking} />, { wrapper })
    expect(screen.getByText('Маникюр')).toBeInTheDocument()
  })

  it('renders PENDING status badge', () => {
    render(<BookingCard booking={baseBooking} />, { wrapper })
    expect(screen.getByText('Ожидает подтверждения')).toBeInTheDocument()
  })

  it('renders CONFIRMED status badge', () => {
    const confirmed: Booking = { ...baseBooking, status: 'CONFIRMED' }
    render(<BookingCard booking={confirmed} />, { wrapper })
    expect(screen.getByText('Подтверждена')).toBeInTheDocument()
  })

  it('renders COMPLETED status badge', () => {
    const completed: Booking = { ...baseBooking, status: 'COMPLETED' }
    render(<BookingCard booking={completed} />, { wrapper })
    expect(screen.getByText('Завершена')).toBeInTheDocument()
  })

  it('renders CANCELLED status badge', () => {
    const cancelled: Booking = { ...baseBooking, status: 'CANCELLED' }
    render(<BookingCard booking={cancelled} />, { wrapper })
    expect(screen.getByText('Отменена')).toBeInTheDocument()
  })

  it('shows cancel button for CLIENT with PENDING booking (when a cancel handler is wired)', () => {
    render(<BookingCard booking={baseBooking} userRole="CLIENT" onCancel={vi.fn()} />, { wrapper })
    expect(screen.getByText('Отменить запись')).toBeInTheDocument()
  })

  it('hides the inline cancel button when no onCancel handler is provided', () => {
    // Regression guard for the "undo silently dead" bug: BookingCard must not run its own
    // deferred-cancel (the optimistic patch unmounts the card and its unmount-commit fires
    // the DELETE within a frame). The button only appears when a stable parent owns the flow.
    render(<BookingCard booking={baseBooking} userRole="CLIENT" />, { wrapper })
    expect(screen.queryByText('Отменить запись')).not.toBeInTheDocument()
  })

  it('delegates cancel to the parent onCancel with the booking id (undo stays parent-owned)', () => {
    const onCancel = vi.fn()
    render(<BookingCard booking={baseBooking} userRole="CLIENT" onCancel={onCancel} />, { wrapper })
    fireEvent.click(screen.getByTestId('booking-card-cancel-btn'))
    expect(onCancel).toHaveBeenCalledWith('b1')
  })

  it('hides cancel button for COMPLETED booking', () => {
    const completed: Booking = { ...baseBooking, status: 'COMPLETED', canCancel: false }
    render(<BookingCard booking={completed} userRole="CLIENT" />, { wrapper })
    expect(screen.queryByText('Отменить запись')).not.toBeInTheDocument()
  })

  it('shows late cancellation badge for cancelled booking with lateCancellation', () => {
    const late: Booking = { ...baseBooking, status: 'CANCELLED', lateCancellation: true }
    render(<BookingCard booking={late} />, { wrapper })
    expect(screen.getByText('Поздняя отмена')).toBeInTheDocument()
    expect(screen.getByText('Отменена')).toBeInTheDocument()
  })

  it('does not show late cancellation badge when lateCancellation is false', () => {
    const cancelled: Booking = { ...baseBooking, status: 'CANCELLED', lateCancellation: false }
    render(<BookingCard booking={cancelled} />, { wrapper })
    expect(screen.queryByText('Поздняя отмена')).not.toBeInTheDocument()
  })

  it('does not show late cancellation badge for non-cancelled booking', () => {
    const confirmed: Booking = { ...baseBooking, status: 'CONFIRMED', lateCancellation: true }
    render(<BookingCard booking={confirmed} />, { wrapper })
    expect(screen.queryByText('Поздняя отмена')).not.toBeInTheDocument()
  })

  it('shows review button for COMPLETED booking as CLIENT when canReview', () => {
    const completed: Booking = { ...baseBooking, status: 'COMPLETED', canCancel: false, canReview: true }
    render(<BookingCard booking={completed} userRole="CLIENT" />, { wrapper })
    expect(screen.getByText('Оставить отзыв')).toBeInTheDocument()
  })

  it('hides review button when canReview is false', () => {
    const completed: Booking = { ...baseBooking, status: 'COMPLETED', canCancel: false, canReview: false }
    render(<BookingCard booking={completed} userRole="CLIENT" />, { wrapper })
    expect(screen.queryByText('Оставить отзыв')).not.toBeInTheDocument()
  })

  it('does not show review button for PENDING booking', () => {
    render(<BookingCard booking={baseBooking} userRole="CLIENT" />, { wrapper })
    expect(screen.queryByText('Оставить отзыв')).not.toBeInTheDocument()
  })

  it('does not show review button for MASTER role', () => {
    const completed: Booking = { ...baseBooking, status: 'COMPLETED', canReview: true }
    render(<BookingCard booking={completed} userRole="MASTER" />, { wrapper })
    expect(screen.queryByText('Оставить отзыв')).not.toBeInTheDocument()
  })

  it('shows cancellation message for active booking', () => {
    render(<BookingCard booking={baseBooking} userRole="CLIENT" />, { wrapper })
    expect(screen.getByText('Бесплатная отмена до 14.03 10:00')).toBeInTheDocument()
  })

  it('hides cancellation message when payments are off (deposit language would confuse)', () => {
    payments.on = false
    render(<BookingCard booking={baseBooking} userRole="CLIENT" />, { wrapper })
    expect(screen.queryByText('Бесплатная отмена до 14.03 10:00')).not.toBeInTheDocument()
    expect(screen.queryByTestId('booking-card-cancel-info')).not.toBeInTheDocument()
  })

  it('shows master avatar', () => {
    render(<BookingCard booking={baseBooking} userRole="CLIENT" />, { wrapper })
    expect(screen.getByTestId('booking-card-avatar')).toBeInTheDocument()
  })

  it('shows payment badge "Оплачено" when paymentStatus is CAPTURED', () => {
    const booking: Booking = { ...baseBooking, status: 'CONFIRMED', paymentStatus: 'CAPTURED' }
    render(<BookingCard booking={booking} />, { wrapper })
    expect(screen.getByText('Оплачено')).toBeInTheDocument()
  })

  it('shows payment badge "Ожидает оплаты" when paymentStatus is PENDING', () => {
    const booking: Booking = { ...baseBooking, paymentStatus: 'PENDING' }
    render(<BookingCard booking={booking} />, { wrapper })
    expect(screen.getByText('Ожидает оплаты')).toBeInTheDocument()
  })

  it('shows payment badge "Возврат" when paymentStatus is REFUNDED', () => {
    const booking: Booking = { ...baseBooking, status: 'CANCELLED', paymentStatus: 'REFUNDED' }
    render(<BookingCard booking={booking} />, { wrapper })
    expect(screen.getByText('Возврат')).toBeInTheDocument()
  })

  it('does not show payment badge when paymentStatus is undefined', () => {
    render(<BookingCard booking={baseBooking} />, { wrapper })
    expect(screen.queryByText('Оплачено')).not.toBeInTheDocument()
    expect(screen.queryByText('Ожидает оплаты')).not.toBeInTheDocument()
    expect(screen.queryByText('Возврат')).not.toBeInTheDocument()
  })

  it('shows "Создаётся..." badge for CREATING paymentStatus', () => {
    const booking: Booking = { ...baseBooking, paymentStatus: 'CREATING' }
    render(<BookingCard booking={booking} />, { wrapper })
    expect(screen.getByText('Создаётся...')).toBeInTheDocument()
  })

  it('shows "Ошибка оплаты" badge for FAILED paymentStatus', () => {
    const booking: Booking = { ...baseBooking, paymentStatus: 'FAILED' }
    render(<BookingCard booking={booking} />, { wrapper })
    expect(screen.getByText('Ошибка оплаты')).toBeInTheDocument()
  })

  it('shows "Отменена" badge for CANCELED paymentStatus', () => {
    const booking: Booking = { ...baseBooking, paymentStatus: 'CANCELED' }
    render(<BookingCard booking={booking} />, { wrapper })
    // payment "Отменена" badge — same text as booking CANCELLED status but different context
    const badges = screen.getAllByText('Отменена')
    expect(badges.length).toBeGreaterThanOrEqual(1)
  })

  it('shows "Оплатить" button for CLIENT + PENDING paymentStatus + depositConfirmationUrl', () => {
    const booking: Booking = {
      ...baseBooking,
      paymentStatus: 'PENDING',
      depositConfirmationUrl: 'https://securepay.tinkoff.ru/v2/Pay',
    }
    render(<BookingCard booking={booking} userRole="CLIENT" />, { wrapper })
    expect(screen.getByText('Оплатить')).toBeInTheDocument()
  })

  it('does not show "Оплатить" button when paymentStatus is PENDING but no depositConfirmationUrl', () => {
    const booking: Booking = { ...baseBooking, paymentStatus: 'PENDING' }
    render(<BookingCard booking={booking} userRole="CLIENT" />, { wrapper })
    expect(screen.queryByText('Оплатить')).not.toBeInTheDocument()
  })

  it('does not show "Оплатить" button for MASTER role', () => {
    const booking: Booking = {
      ...baseBooking,
      paymentStatus: 'PENDING',
      depositConfirmationUrl: 'https://securepay.tinkoff.ru/v2/Pay',
    }
    render(<BookingCard booking={booking} userRole="MASTER" />, { wrapper })
    expect(screen.queryByText('Оплатить')).not.toBeInTheDocument()
  })

  it('does not show "Оплатить" button when paymentStatus is CAPTURED', () => {
    const booking: Booking = {
      ...baseBooking,
      status: 'CONFIRMED',
      paymentStatus: 'CAPTURED',
      depositConfirmationUrl: 'https://securepay.tinkoff.ru/v2/Pay',
    }
    render(<BookingCard booking={booking} userRole="CLIENT" />, { wrapper })
    expect(screen.queryByText('Оплатить')).not.toBeInTheDocument()
  })

  // M3 tests
  it('cancel button inherits default h-11 (no size="sm")', () => {
    render(<BookingCard booking={baseBooking} userRole="CLIENT" onCancel={vi.fn()} />, { wrapper })
    const cancelBtn = screen.getByTestId('booking-card-cancel-btn')
    expect(cancelBtn.className).not.toContain('h-8')
  })

  it('pay button inherits default h-11 (no size="sm")', () => {
    const booking: Booking = {
      ...baseBooking,
      paymentStatus: 'PENDING',
      depositConfirmationUrl: 'https://securepay.tinkoff.ru/v2/Pay',
    }
    render(<BookingCard booking={booking} userRole="CLIENT" />, { wrapper })
    const payBtn = screen.getByText('Оплатить').closest('button')!
    expect(payBtn.className).not.toContain('h-8')
  })

  // --- Client reputation ---

  it('renders client name for MASTER role when client data present', () => {
    const booking: Booking = {
      ...baseBooking,
      client: {
        name: 'Мария Петрова', completedBookings: 3, noShowCount: 0,
        recentNoShowCount: 0, lateCancellationCount: 0,
        riskLevel: 'NONE', signals: ['trusted_regular'], actionHint: undefined, tags: [],
      },
    }
    render(<BookingCard booking={booking} userRole="MASTER" />, { wrapper })
    expect(screen.getByText('Мария Петрова')).toBeInTheDocument()
    expect(screen.getByTestId('booking-card-signal')).toHaveTextContent('Постоянный клиент')
  })

  it('renders CLIENT_ARRIVED status badge', () => {
    const arrived: Booking = { ...baseBooking, status: 'CLIENT_ARRIVED' }
    render(<BookingCard booking={arrived} />, { wrapper })
    expect(screen.getByText('Клиент на месте')).toBeInTheDocument()
  })

  it('shows AUTHORIZED payment badge as "Средства зарезервированы"', () => {
    const booking: Booking = { ...baseBooking, status: 'CONFIRMED', paymentStatus: 'AUTHORIZED' }
    render(<BookingCard booking={booking} />, { wrapper })
    expect(screen.getByText('Средства зарезервированы')).toBeInTheDocument()
  })

  it('shows warning icon colored by risk level', () => {
    const booking: Booking = {
      ...baseBooking,
      client: {
        name: 'Мария', completedBookings: 0, noShowCount: 5,
        recentNoShowCount: 3, lateCancellationCount: 4,
        riskLevel: 'HIGH', signals: ['frequent_no_show', 'frequent_late_cancel'],
        actionHint: 'Рекомендуем предоплату', tags: [],
      },
    }
    render(<BookingCard booking={booking} userRole="MASTER" />, { wrapper })
    const icon = screen.getByTestId('client-warning-icon')
    expect(icon).toBeInTheDocument()
    expect(icon.getAttribute('class')).toContain('text-state-error')
  })
})
