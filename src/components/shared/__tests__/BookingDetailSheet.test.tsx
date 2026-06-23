import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { Booking } from '@/types/api'

vi.mock('@/lib/payments-enabled', () => ({ isPaymentsEnabled: () => true }))

const mockPush = vi.fn()
vi.mock('next/navigation', async () => {
  const actual = await vi.importActual<object>('next/navigation')
  return {
    ...actual,
    useRouter: () => ({
      push: mockPush,
      replace: vi.fn(),
      back: vi.fn(),
      prefetch: vi.fn(),
    }),
    usePathname: () => '/',
    useSearchParams: () => new URLSearchParams(),
  }
})

const mockCancelMutate = vi.fn()
const mockConfirmMutate = vi.fn()
const mockCompleteMutate = vi.fn()
const mockNoShowMutate = vi.fn()
const mockArriveMutate = vi.fn()

vi.mock('@/hooks/useBookings', () => ({
  useCancelBooking: () => ({
    mutate: mockCancelMutate,
    isPending: false,
  }),
  useConfirmBooking: () => ({
    mutate: mockConfirmMutate,
    isPending: false,
  }),
  useCompleteBooking: () => ({
    mutate: mockCompleteMutate,
    isPending: false,
  }),
  useNoShow: () => ({
    mutate: mockNoShowMutate,
    isPending: false,
  }),
  useArriveBooking: () => ({
    mutate: mockArriveMutate,
    isPending: false,
  }),
}))

vi.mock('@/hooks/usePayment', () => ({
  usePayment: () => ({
    state: 'idle',
    redirectToPayment: vi.fn(),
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

vi.mock('@/hooks/useClientCrm', () => ({
  useUpdateBookingNote: () => ({
    mutate: vi.fn(),
    isPending: false,
  }),
}))

import { BookingDetailSheet } from '../BookingDetailSheet'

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
  tipWindowEndsAt: undefined,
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

describe('BookingDetailSheet', () => {
  beforeEach(() => {
    mockPush.mockClear()
    mockCancelMutate.mockClear()
    mockConfirmMutate.mockClear()
    mockCompleteMutate.mockClear()
    mockNoShowMutate.mockClear()
    mockArriveMutate.mockClear()
  })

  it('renders master info for CLIENT role', () => {
    render(
      <BookingDetailSheet booking={baseBooking} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.getByTestId('detail-master-name')).toHaveTextContent('Анна Иванова')
    expect(screen.getByTestId('detail-master-city')).toHaveTextContent('Москва')
  })

  it('renders service info', () => {
    render(
      <BookingDetailSheet booking={baseBooking} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.getByTestId('detail-service-title')).toHaveTextContent('Маникюр')
  })

  it('renders status explanation text for PENDING', () => {
    render(
      <BookingDetailSheet booking={baseBooking} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.getByTestId('detail-status-explain')).toHaveTextContent('Ожидает подтверждения мастером')
  })

  it('renders cancel button for PENDING client booking with canCancel', () => {
    render(
      <BookingDetailSheet booking={baseBooking} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.getByTestId('detail-cancel-btn')).toBeInTheDocument()
  })

  it('auto-opens the review form when autoOpenReview is set for a reviewable booking', async () => {
    const reviewable: Booking = { ...baseBooking, status: 'COMPLETED', canCancel: false, canReview: true }
    render(
      <BookingDetailSheet booking={reviewable} open autoOpenReview onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(await screen.findByText('Отзыв о визите')).toBeInTheDocument()
  })

  it('does NOT auto-open the review form for a stale link when the booking is no longer reviewable', () => {
    // canReview=false (already reviewed / not completed): a stale review CTA must
    // not pop an empty form.
    const notReviewable: Booking = { ...baseBooking, status: 'COMPLETED', canCancel: false, canReview: false, hasReview: true }
    render(
      <BookingDetailSheet booking={notReviewable} open autoOpenReview onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.queryByText('Отзыв о визите')).not.toBeInTheDocument()
  })

  it('does NOT auto-open the review form when autoOpenReview is false', () => {
    const reviewable: Booking = { ...baseBooking, status: 'COMPLETED', canCancel: false, canReview: true }
    render(
      <BookingDetailSheet booking={reviewable} open autoOpenReview={false} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.queryByText('Отзыв о визите')).not.toBeInTheDocument()
  })

  it('hides cancel button for COMPLETED booking', () => {
    const completed: Booking = { ...baseBooking, status: 'COMPLETED', canCancel: false }
    render(
      <BookingDetailSheet booking={completed} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.queryByTestId('detail-cancel-btn')).not.toBeInTheDocument()
  })

  it('renders review button when canReview is true', () => {
    const completed: Booking = { ...baseBooking, status: 'COMPLETED', canCancel: false, canReview: true }
    render(
      <BookingDetailSheet booking={completed} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.getByTestId('detail-review-btn')).toHaveTextContent('Оценить визит')
  })

  it('hides review button when canReview is false', () => {
    const completed: Booking = { ...baseBooking, status: 'COMPLETED', canCancel: false, canReview: false }
    render(
      <BookingDetailSheet booking={completed} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.queryByTestId('detail-review-btn')).not.toBeInTheDocument()
  })

  it('renders "Записаться снова" when canBookAgain is true', () => {
    const completed: Booking = { ...baseBooking, status: 'COMPLETED', canCancel: false, canBookAgain: true }
    render(
      <BookingDetailSheet booking={completed} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.getByTestId('detail-rebook-btn')).toHaveTextContent('Записаться снова')
  })

  it('renders confirm/complete for master PENDING booking', () => {
    render(
      <BookingDetailSheet booking={baseBooking} open={true} onOpenChange={vi.fn()} userRole="MASTER" />,
      { wrapper }
    )
    expect(screen.getByTestId('detail-confirm-btn')).toHaveTextContent('Подтвердить')
    expect(screen.getByTestId('detail-master-cancel-btn')).toBeInTheDocument()
  })

  it('renders arrive/noshow/cancel for master CONFIRMED booking', () => {
    const confirmed: Booking = { ...baseBooking, status: 'CONFIRMED', canCancel: false }
    render(
      <BookingDetailSheet booking={confirmed} open={true} onOpenChange={vi.fn()} userRole="MASTER" />,
      { wrapper }
    )
    expect(screen.getByTestId('detail-arrive-btn')).toHaveTextContent('Клиент пришёл')
    expect(screen.getByTestId('detail-noshow-btn')).toHaveTextContent('Не пришёл')
    expect(screen.getByTestId('detail-master-cancel-btn')).toBeInTheDocument()
    expect(screen.queryByTestId('detail-complete-btn')).not.toBeInTheDocument()
  })

  it('renders «Дублировать запись» for a master when onDuplicate is provided and calls it on click (T0.6)', () => {
    const onDuplicate = vi.fn()
    render(
      <BookingDetailSheet booking={baseBooking} open onOpenChange={vi.fn()} userRole="MASTER" onDuplicate={onDuplicate} />,
      { wrapper }
    )
    fireEvent.click(screen.getByRole('button', { name: /Дублировать запись/ }))
    expect(onDuplicate).toHaveBeenCalledTimes(1)
  })

  it('hides «Дублировать запись» when onDuplicate is not provided', () => {
    render(
      <BookingDetailSheet booking={baseBooking} open onOpenChange={vi.fn()} userRole="MASTER" />,
      { wrapper }
    )
    expect(screen.queryByRole('button', { name: /Дублировать запись/ })).not.toBeInTheDocument()
  })

  it('calls cancel mutation when cancel button clicked', () => {
    render(
      <BookingDetailSheet booking={baseBooking} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    fireEvent.click(screen.getByTestId('detail-cancel-btn'))
    expect(mockCancelMutate).toHaveBeenCalledWith(
      { id: 'b1' },
      expect.objectContaining({ onSuccess: expect.any(Function) })
    )
  })

  it('shows cancellation message for active booking', () => {
    render(
      <BookingDetailSheet booking={baseBooking} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.getByTestId('detail-cancellation-info')).toHaveTextContent('Бесплатная отмена до 14.03 10:00')
  })

  it('returns null when booking is null', () => {
    const { container } = render(
      <BookingDetailSheet booking={null} open={false} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(container.innerHTML).toBe('')
  })

  it('renders "Нужна помощь" button', () => {
    render(
      <BookingDetailSheet booking={baseBooking} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.getByTestId('detail-help-btn')).toBeInTheDocument()
    expect(screen.getByTestId('detail-help-btn')).toHaveTextContent('Нужна помощь')
  })

  it('navigates to /tickets/new with bookingId and source on click', () => {
    const onOpenChange = vi.fn()
    render(
      <BookingDetailSheet booking={baseBooking} open={true} onOpenChange={onOpenChange} />,
      { wrapper }
    )
    fireEvent.click(screen.getByTestId('detail-help-btn'))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(mockPush).toHaveBeenCalledWith(
      expect.stringContaining('/tickets/new?bookingId=b1')
    )
    expect(mockPush).toHaveBeenCalledWith(
      expect.stringContaining('source=BOOKING_DETAIL')
    )
  })

  // --- Tips ---

  it('shows tip button when canTip is true', () => {
    const tipBooking = { ...baseBooking, status: 'COMPLETED' as const, canTip: true, canCancel: false }
    render(
      <BookingDetailSheet booking={tipBooking} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.getByTestId('detail-tip-btn')).toBeInTheDocument()
  })

  it('shows tip sent indicator when hasTip is true', () => {
    const tippedBooking = { ...baseBooking, status: 'COMPLETED' as const, hasTip: true, canTip: false, canCancel: false }
    render(
      <BookingDetailSheet booking={tippedBooking} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.getByTestId('detail-tip-sent')).toHaveTextContent('Чаевые отправлены')
  })

  it('does not show tip button when canTip is false', () => {
    render(
      <BookingDetailSheet booking={baseBooking} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.queryByTestId('detail-tip-btn')).not.toBeInTheDocument()
  })

  it('does not show tip sent indicator when hasTip is false', () => {
    render(
      <BookingDetailSheet booking={baseBooking} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.queryByTestId('detail-tip-sent')).not.toBeInTheDocument()
  })

  // --- Client reputation ---

  it('renders client name for master role when name present', () => {
    const booking: Booking = {
      ...baseBooking,
      client: {
        name: 'Мария Петрова', completedBookings: 2, noShowCount: 0,
        recentNoShowCount: 0, lateCancellationCount: 0,
        riskLevel: 'NONE', signals: ['returning_client'], actionHint: undefined, tags: [],
      },
    }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} userRole="MASTER" />,
      { wrapper }
    )
    expect(screen.getByTestId('detail-client-name')).toHaveTextContent('Мария Петрова')
  })

  it('renders fallback "Клиент" + ID when no name', () => {
    const booking: Booking = {
      ...baseBooking,
      client: {
        name: undefined, completedBookings: 0, noShowCount: 0,
        recentNoShowCount: 0, lateCancellationCount: 0,
        riskLevel: 'NONE', signals: [], actionHint: undefined, tags: [],
      },
    }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} userRole="MASTER" />,
      { wrapper }
    )
    expect(screen.getByTestId('detail-client-name')).toHaveTextContent('Клиент')
    expect(screen.getByText(`ID ${baseBooking.clientId.slice(0, 6)}`)).toBeInTheDocument()
  })

  it('renders local visits "У вас: N визитов"', () => {
    const booking: Booking = {
      ...baseBooking,
      client: {
        name: 'Мария', completedBookings: 4, noShowCount: 0,
        recentNoShowCount: 0, lateCancellationCount: 0,
        riskLevel: 'NONE', signals: ['trusted_regular'], actionHint: undefined, tags: [],
      },
    }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} userRole="MASTER" />,
      { wrapper }
    )
    expect(screen.getByTestId('detail-client-local')).toHaveTextContent('У вас: 4 визита')
  })

  it('renders global stats with no-show and late-cancel counts', () => {
    const booking: Booking = {
      ...baseBooking,
      client: {
        name: 'Мария', completedBookings: 0, noShowCount: 3,
        recentNoShowCount: 2, lateCancellationCount: 1,
        riskLevel: 'MEDIUM', signals: ['frequent_no_show'], actionHint: 'Рекомендуем предоплату', tags: [],
      },
    }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} userRole="MASTER" />,
      { wrapper }
    )
    expect(screen.getByTestId('detail-client-global')).toBeInTheDocument()
    expect(screen.getByTestId('stat-no-show')).toHaveTextContent('2 неявки за год')
    expect(screen.getByTestId('stat-late-cancel')).toHaveTextContent('1 поздняя отмена за 90 дней')
  })

  it('renders trusted_regular badge for reliable clients', () => {
    const booking: Booking = {
      ...baseBooking,
      client: {
        name: 'Мария', completedBookings: 5, noShowCount: 0,
        recentNoShowCount: 0, lateCancellationCount: 0,
        riskLevel: 'NONE', signals: ['trusted_regular'], actionHint: undefined, tags: [],
      },
    }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} userRole="MASTER" />,
      { wrapper }
    )
    expect(screen.getByTestId('signal-trusted')).toHaveTextContent('Постоянный клиент')
  })

  // --- Reschedule ---

  it('shows reschedule button when canReschedule is true', () => {
    const booking: Booking = {
      ...baseBooking,
      canReschedule: true,
      reschedule: { canRescheduleFree: true, freeUntil: '2099-03-14T10:00:00Z', message: 'Бесплатный перенос', reasonBlocked: undefined, reasonBlockedMessage: undefined, rescheduleCount: 0, maxReschedules: 3, remainingReschedules: 3 },
    }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.getByTestId('detail-reschedule-btn')).toBeInTheDocument()
    expect(screen.getByTestId('detail-reschedule-btn')).toHaveTextContent('Перенести запись')
  })

  it('hides reschedule button when canReschedule is false', () => {
    const booking: Booking = {
      ...baseBooking,
      canReschedule: false,
      reschedule: { canRescheduleFree: false, freeUntil: undefined, message: '', reasonBlocked: 'BOOKING_NOT_ACTIVE', reasonBlockedMessage: undefined, rescheduleCount: 0, maxReschedules: 3, remainingReschedules: 3 },
    }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.queryByTestId('detail-reschedule-btn')).not.toBeInTheDocument()
  })

  it('shows reasonBlockedMessage when canReschedule=false with TOO_SOON reason', () => {
    const booking: Booking = {
      ...baseBooking,
      status: 'CONFIRMED',
      canReschedule: false,
      reschedule: { canRescheduleFree: false, freeUntil: undefined, message: '', reasonBlocked: 'TOO_SOON', reasonBlockedMessage: 'Перенос недоступен менее чем за 30 минут до записи', rescheduleCount: 0, maxReschedules: 3, remainingReschedules: 3 },
    }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.getByTestId('reschedule-blocked-reason')).toHaveTextContent('Перенос недоступен менее чем за 30 минут до записи')
  })

  it('renders action hint for risky clients', () => {
    const booking: Booking = {
      ...baseBooking,
      client: {
        name: 'Мария', completedBookings: 0, noShowCount: 5,
        recentNoShowCount: 3, lateCancellationCount: 4,
        riskLevel: 'HIGH', signals: ['frequent_no_show', 'frequent_late_cancel'],
        actionHint: 'Рекомендуем предоплату', tags: [],
      },
    }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} userRole="MASTER" />,
      { wrapper }
    )
    expect(screen.getByTestId('detail-action-hint')).toHaveTextContent('Рекомендуем предоплату')
    expect(screen.getByTestId('risk-level')).toHaveTextContent('Высокий риск')
  })

  // --- CLIENT_ARRIVED ---

  it('renders complete only for master CLIENT_ARRIVED booking', () => {
    const arrived: Booking = { ...baseBooking, status: 'CLIENT_ARRIVED', canCancel: false }
    render(
      <BookingDetailSheet booking={arrived} open={true} onOpenChange={vi.fn()} userRole="MASTER" />,
      { wrapper }
    )
    expect(screen.getByTestId('detail-complete-btn')).toHaveTextContent('Завершить визит')
    expect(screen.queryByTestId('detail-arrive-btn')).not.toBeInTheDocument()
    expect(screen.queryByTestId('detail-noshow-btn')).not.toBeInTheDocument()
    expect(screen.queryByTestId('detail-master-cancel-btn')).not.toBeInTheDocument()
  })

  it('renders CLIENT_ARRIVED status explain for client', () => {
    const arrived: Booking = { ...baseBooking, status: 'CLIENT_ARRIVED', canCancel: false }
    render(
      <BookingDetailSheet booking={arrived} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.getByTestId('detail-status-explain')).toHaveTextContent('Клиент на месте, услуга оказывается')
  })

  it('hides cancel button for CLIENT_ARRIVED booking (canCancel=false)', () => {
    const arrived: Booking = { ...baseBooking, status: 'CLIENT_ARRIVED', canCancel: false }
    render(
      <BookingDetailSheet booking={arrived} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.queryByTestId('detail-cancel-btn')).not.toBeInTheDocument()
  })

  it('calls arrive mutation when arrive button clicked', () => {
    const confirmed: Booking = { ...baseBooking, status: 'CONFIRMED', canCancel: false }
    render(
      <BookingDetailSheet booking={confirmed} open={true} onOpenChange={vi.fn()} userRole="MASTER" />,
      { wrapper }
    )
    fireEvent.click(screen.getByTestId('detail-arrive-btn'))
    expect(mockArriveMutate).toHaveBeenCalledWith(
      'b1',
      expect.objectContaining({ onSuccess: expect.any(Function) })
    )
  })

  // --- Payment breakdown ---

  it('shows payment breakdown for active DEPOSIT_PLUS_CASH booking', () => {
    const booking: Booking = {
      ...baseBooking,
      status: 'CONFIRMED',
      paymentMode: 'DEPOSIT_PLUS_CASH',
    }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    const breakdown = screen.getByTestId('detail-payment-breakdown')
    expect(breakdown).toHaveTextContent('400') // 20% of 2000
    expect(breakdown).toHaveTextContent('предоплата')
    expect(breakdown).toHaveTextContent('1600')
  })

  it('shows FULL_CARD breakdown for active booking', () => {
    const booking: Booking = {
      ...baseBooking,
      status: 'CONFIRMED',
      paymentMode: 'FULL_CARD',
    }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    const breakdown = screen.getByTestId('detail-payment-breakdown')
    expect(breakdown).toHaveTextContent('2000')
    expect(breakdown).toHaveTextContent('после визита')
  })

  it('shows payment breakdown for COMPLETED booking', () => {
    const booking: Booking = {
      ...baseBooking,
      status: 'COMPLETED',
      canCancel: false,
      paymentMode: 'DEPOSIT_PLUS_CASH',
    }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    const breakdown = screen.getByTestId('detail-payment-breakdown')
    expect(breakdown).toHaveTextContent('400')
    expect(breakdown).toHaveTextContent('предоплата')
  })

  it('shows default deposit breakdown when paymentMode is undefined', () => {
    const booking: Booking = { ...baseBooking, paymentMode: undefined as never }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    const breakdown = screen.getByTestId('detail-payment-breakdown')
    expect(breakdown).toHaveTextContent('400')
    expect(breakdown).toHaveTextContent('предоплата')
  })

  // --- Payment status badge ---

  it('shows payment status badge for AUTHORIZED', () => {
    const booking: Booking = { ...baseBooking, status: 'CONFIRMED', paymentStatus: 'AUTHORIZED' }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.getByTestId('detail-payment-status')).toHaveTextContent('Средства зарезервированы')
  })

  it('does not show payment status badge when paymentStatus is undefined', () => {
    render(
      <BookingDetailSheet booking={baseBooking} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.queryByTestId('detail-payment-status')).not.toBeInTheDocument()
  })

  it('shows breakdown for CANCELLED booking', () => {
    const booking: Booking = {
      ...baseBooking,
      status: 'CANCELLED',
      canCancel: false,
      paymentMode: 'DEPOSIT_PLUS_CASH',
    }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    const breakdown = screen.getByTestId('detail-payment-breakdown')
    expect(breakdown).toHaveTextContent('400')
    expect(breakdown).toHaveTextContent('предоплата')
  })

  it('shows payment mode label for FULL_CARD', () => {
    const booking: Booking = {
      ...baseBooking,
      status: 'CONFIRMED',
      paymentMode: 'FULL_CARD',
    }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.getByTestId('detail-payment-mode')).toHaveTextContent('Картой целиком')
  })

  it('shows payment mode label for DEPOSIT_PLUS_CASH', () => {
    const booking: Booking = {
      ...baseBooking,
      status: 'CONFIRMED',
      paymentMode: 'DEPOSIT_PLUS_CASH',
    }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.getByTestId('detail-payment-mode')).toHaveTextContent('Предоплата + наличные')
  })

  it('no payment mode label when paymentMode is undefined', () => {
    const booking: Booking = { ...baseBooking, paymentMode: undefined as never }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.queryByTestId('detail-payment-mode')).not.toBeInTheDocument()
  })

  it('no payment info when service.price is 0', () => {
    const booking: Booking = {
      ...baseBooking,
      service: { id: 's1', title: 'Консультация', durationMinutes: 30, price: 0 },
    }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.queryByTestId('detail-payment-breakdown')).not.toBeInTheDocument()
    expect(screen.queryByTestId('detail-payment-mode')).not.toBeInTheDocument()
  })

  it('no payment info when service is missing', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const booking: Booking = { ...baseBooking, service: undefined as any }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} />,
      { wrapper }
    )
    expect(screen.queryByTestId('detail-payment-breakdown')).not.toBeInTheDocument()
  })

  // --- CRM Summary tests ---

  it('shows CRM alert banner for MASTER', () => {
    const booking: Booking = {
      ...baseBooking,
      client: { ...baseBooking.client!, alert: 'АЛЛЕРГИЯ НА АММИАК', completedBookings: 3, noShowCount: 0, recentNoShowCount: 0, lateCancellationCount: 0, riskLevel: 'NONE', signals: [], tags: [] },
    }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} userRole="MASTER" />,
      { wrapper }
    )
    expect(screen.getByTestId('crm-alert')).toHaveTextContent('АЛЛЕРГИЯ НА АММИАК')
  })

  it('hides CRM alert when null', () => {
    const booking: Booking = {
      ...baseBooking,
      client: { ...baseBooking.client!, completedBookings: 1, noShowCount: 0, recentNoShowCount: 0, lateCancellationCount: 0, riskLevel: 'NONE', signals: [], tags: [] },
    }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} userRole="MASTER" />,
      { wrapper }
    )
    expect(screen.queryByTestId('crm-alert')).not.toBeInTheDocument()
  })

  it('shows CRM segment badge', () => {
    const booking: Booking = {
      ...baseBooking,
      client: { ...baseBooking.client!, segment: 'LOYAL', completedBookings: 5, noShowCount: 0, recentNoShowCount: 0, lateCancellationCount: 0, riskLevel: 'NONE', signals: [], tags: [] },
    }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} userRole="MASTER" />,
      { wrapper }
    )
    expect(screen.getByTestId('crm-segment')).toHaveTextContent('Постоянный')
  })

  it('shows CRM tags as badges', () => {
    const booking: Booking = {
      ...baseBooking,
      client: { ...baseBooking.client!, completedBookings: 1, noShowCount: 0, recentNoShowCount: 0, lateCancellationCount: 0, riskLevel: 'NONE', signals: [], tags: [{ id: 't1', name: 'VIP', color: '#EF4444' }, { id: 't2', name: 'Аллергик' }] },
    }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} userRole="MASTER" />,
      { wrapper }
    )
    const tagBadges = screen.getAllByTestId('crm-tag')
    expect(tagBadges).toHaveLength(2)
    expect(tagBadges[0]).toHaveTextContent('VIP')
    expect(tagBadges[1]).toHaveTextContent('Аллергик')
  })

  it('shows star rating', () => {
    const booking: Booking = {
      ...baseBooking,
      client: { ...baseBooking.client!, internalRating: 4, completedBookings: 3, noShowCount: 0, recentNoShowCount: 0, lateCancellationCount: 0, riskLevel: 'NONE', signals: [], tags: [] },
    }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} userRole="MASTER" />,
      { wrapper }
    )
    expect(screen.getByTestId('crm-rating')).toBeInTheDocument()
  })

  it('shows last visit notes', () => {
    const booking: Booking = {
      ...baseBooking,
      client: { ...baseBooking.client!, lastVisitNotes: '8% оксид, тон 7.1', completedBookings: 3, noShowCount: 0, recentNoShowCount: 0, lateCancellationCount: 0, riskLevel: 'NONE', signals: [], tags: [] },
    }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} userRole="MASTER" />,
      { wrapper }
    )
    expect(screen.getByTestId('crm-last-notes')).toHaveTextContent('8% оксид, тон 7.1')
  })

  it('hides last visit notes when null', () => {
    const booking: Booking = {
      ...baseBooking,
      client: { ...baseBooking.client!, completedBookings: 3, noShowCount: 0, recentNoShowCount: 0, lateCancellationCount: 0, riskLevel: 'NONE', signals: [], tags: [] },
    }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} userRole="MASTER" />,
      { wrapper }
    )
    expect(screen.queryByTestId('crm-last-notes')).not.toBeInTheDocument()
  })

  it('shows master note textarea for MASTER role', () => {
    render(
      <BookingDetailSheet booking={baseBooking} open={true} onOpenChange={vi.fn()} userRole="MASTER" />,
      { wrapper }
    )
    expect(screen.getByTestId('master-note-input')).toBeInTheDocument()
  })

  it('hides CRM for CLIENT role', () => {
    const booking: Booking = {
      ...baseBooking,
      client: { ...baseBooking.client!, alert: 'SECRET ALERT', segment: 'LOYAL', completedBookings: 5, noShowCount: 0, recentNoShowCount: 0, lateCancellationCount: 0, riskLevel: 'NONE', signals: [], tags: [{ id: 't1', name: 'VIP' }] },
    }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} userRole="CLIENT" />,
      { wrapper }
    )
    expect(screen.queryByTestId('crm-alert')).not.toBeInTheDocument()
    expect(screen.queryByTestId('crm-segment')).not.toBeInTheDocument()
    expect(screen.queryByTestId('master-note-input')).not.toBeInTheDocument()
  })

  it('hides CRM when client is null', () => {
    const booking: Booking = { ...baseBooking, client: undefined }
    render(
      <BookingDetailSheet booking={booking} open={true} onOpenChange={vi.fn()} userRole="MASTER" />,
      { wrapper }
    )
    expect(screen.queryByTestId('crm-alert')).not.toBeInTheDocument()
    expect(screen.queryByTestId('crm-badges')).not.toBeInTheDocument()
  })
})
