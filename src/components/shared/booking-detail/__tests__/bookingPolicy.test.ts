import { describe, it, expect, vi, afterEach } from 'vitest'
import { resolveStatusModel, resolvePaymentModel, resolveActionsModel } from '../bookingPolicy'
import type { Booking } from '@/types/api'

// Controllable payments flag — defaults ON so legacy assertions hold; the
// Offline-Settlement cases below flip it to OFF and reset in afterEach.
const payments = vi.hoisted(() => ({ on: true }))
vi.mock('@/lib/payments-enabled', () => ({ isPaymentsEnabled: () => payments.on }))

afterEach(() => {
  payments.on = true
})

function makeBooking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: 'b1',
    bookingNumber: 'B-0001',
    masterId: 'm1',
    masterName: 'Анна',
    serviceId: 's1',
    serviceTitle: 'Стрижка',
    startsAt: '2025-06-15T10:00:00Z',
    endsAt: '2025-06-15T11:00:00Z',
    status: 'CONFIRMED',
    createdAt: '2025-06-01T00:00:00Z',
    canCancel: false,
    canReschedule: false,
    canReview: false,
    canTip: false,
    hasTip: false,
    canBookAgain: false,
    chatAvailable: false,
    unreadChatCount: 0,
    service: { id: 's1', title: 'Стрижка', price: 1500, durationMinutes: 60, active: true } as never,
    ...overrides,
  } as unknown as Booking
}

describe('resolveStatusModel', () => {
  it('returns labels and variants from BOOKING_STATUS_META', () => {
    const m = resolveStatusModel(makeBooking({ status: 'CONFIRMED' }))
    expect(m.statusLabel).toBe('Подтверждена')
    expect(m.statusVariant).toBe('default')
    expect(m.statusExplain).toBe('Всё готово, ждём вас!')
  })

  it('isActive=true for active statuses', () => {
    expect(resolveStatusModel(makeBooking({ status: 'PENDING' })).isActive).toBe(true)
    expect(resolveStatusModel(makeBooking({ status: 'CONFIRMED' })).isActive).toBe(true)
  })

  it('isActive=false for terminal statuses', () => {
    expect(resolveStatusModel(makeBooking({ status: 'COMPLETED' })).isActive).toBe(false)
    expect(resolveStatusModel(makeBooking({ status: 'CANCELLED' })).isActive).toBe(false)
    expect(resolveStatusModel(makeBooking({ status: 'NO_SHOW' })).isActive).toBe(false)
  })

  it('exposes bookingNumber', () => {
    expect(resolveStatusModel(makeBooking({ bookingNumber: 'B-0042' })).bookingNumber).toBe('B-0042')
  })

  it('shows late cancellation marker for CANCELLED + lateCancellation', () => {
    const m = resolveStatusModel(makeBooking({ status: 'CANCELLED', lateCancellation: true } as never))
    expect(m.showLateCancellation).toBe(true)
  })

  it('does not show late cancellation for non-CANCELLED', () => {
    const m = resolveStatusModel(makeBooking({ status: 'CONFIRMED' }))
    expect(m.showLateCancellation).toBe(false)
  })

  it('returns formatted endTime as HH:MM', () => {
    const m = resolveStatusModel(makeBooking())
    expect(m.endTime).toMatch(/^\d{2}:\d{2}$/)
  })

  it('shows cancellation info for an active booking with a message when payments are ON', () => {
    const m = resolveStatusModel(makeBooking({
      status: 'CONFIRMED',
      cancellation: { canCancelFree: true, freeUntil: '2025-06-14T10:00:00Z', message: 'Бесплатная отмена до 14.06 13:00' },
    } as never))
    expect(m.showCancellationInfo).toBe(true)
    expect(m.cancellationMessage).toBe('Бесплатная отмена до 14.06 13:00')
  })

  it('hides cancellation info when payments are OFF — no deposit to forfeit', () => {
    payments.on = false
    const m = resolveStatusModel(makeBooking({
      status: 'CONFIRMED',
      cancellation: { canCancelFree: true, freeUntil: '2025-06-14T10:00:00Z', message: 'Бесплатная отмена до 14.06 13:00' },
    } as never))
    expect(m.showCancellationInfo).toBe(false)
    // The deposit-language message must not leak through the model either.
    expect(m.cancellationMessage).toBeUndefined()
  })
})

describe('resolveActionsModel', () => {
  it('CLIENT only sees client actions when backend permits', () => {
    const m = resolveActionsModel(
      makeBooking({ canCancel: true, canReschedule: true, canReview: true } as never),
      'CLIENT',
    )
    expect(m.canCancel).toBe(true)
    expect(m.canReschedule).toBe(true)
    expect(m.canReview).toBe(true)
    // Master actions stay false
    expect(m.canConfirm).toBe(false)
    expect(m.canComplete).toBe(false)
  })

  it('CLIENT actions all false when backend denies', () => {
    const m = resolveActionsModel(makeBooking(), 'CLIENT')
    expect(m.canCancel).toBe(false)
    expect(m.canReschedule).toBe(false)
    expect(m.canReview).toBe(false)
    expect(m.canTip).toBe(false)
  })

  it('MASTER on PENDING booking can confirm and cancel', () => {
    const m = resolveActionsModel(makeBooking({ status: 'PENDING' }), 'MASTER')
    expect(m.canConfirm).toBe(true)
    expect(m.canMasterCancel).toBe(true)
    // CLIENT actions stay false
    expect(m.canCancel).toBe(false)
    expect(m.canReview).toBe(false)
  })

  it('MASTER on COMPLETED booking has no lifecycle actions', () => {
    const m = resolveActionsModel(makeBooking({ status: 'COMPLETED' }), 'MASTER')
    expect(m.canConfirm).toBe(false)
    expect(m.canComplete).toBe(false)
    expect(m.canArrive).toBe(false)
    expect(m.canMasterCancel).toBe(false)
  })

  it('shared canChat reflects backend chatAvailable flag', () => {
    expect(resolveActionsModel(makeBooking({ chatAvailable: true } as never), 'CLIENT').canChat).toBe(true)
    expect(resolveActionsModel(makeBooking({ chatAvailable: false } as never), 'CLIENT').canChat).toBe(false)
  })

  it('showCalendar false for CANCELLED bookings', () => {
    expect(resolveActionsModel(makeBooking({ status: 'CANCELLED' }), 'CLIENT').showCalendar).toBe(false)
    expect(resolveActionsModel(makeBooking({ status: 'CONFIRMED' }), 'CLIENT').showCalendar).toBe(true)
  })

  it('rescheduleBlockedReason exposed when active but cannot reschedule', () => {
    const m = resolveActionsModel(
      makeBooking({
        status: 'CONFIRMED',
        canReschedule: false,
        reschedule: { reasonBlockedMessage: 'Слишком поздно' },
      } as never),
      'CLIENT',
    )
    expect(m.rescheduleBlockedReason).toBe('Слишком поздно')
  })

  it('showClientCard true for MASTER when client present', () => {
    const m = resolveActionsModel(makeBooking({ client: { id: 'c1', name: 'Bob' } } as never), 'MASTER')
    expect(m.showClientCard).toBe(true)
  })
})

describe('resolvePaymentModel', () => {
  it('CLIENT sees pay button when paymentStatus PENDING + has confirmation url', () => {
    const m = resolvePaymentModel(
      makeBooking({ paymentStatus: 'PENDING', depositConfirmationUrl: 'https://pay/x' } as never),
      'CLIENT',
    )
    expect(m.showPayButton).toBe(true)
    expect(m.depositUrl).toBe('https://pay/x')
  })

  it('MASTER never sees pay button', () => {
    const m = resolvePaymentModel(
      makeBooking({ paymentStatus: 'PENDING', depositConfirmationUrl: 'https://pay/x' } as never),
      'MASTER',
    )
    expect(m.showPayButton).toBe(false)
  })

  it('showBreakdown true when service has price', () => {
    const m = resolvePaymentModel(makeBooking(), 'CLIENT')
    expect(m.showBreakdown).toBe(true)
  })

  it('showBreakdown false when service price is 0', () => {
    const m = resolvePaymentModel(
      makeBooking({ service: { id: 's1', title: 'Free', price: 0, durationMinutes: 30, active: true } as never }),
      'CLIENT',
    )
    expect(m.showBreakdown).toBe(false)
  })
})
