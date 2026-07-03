import { BOOKING_STATUS_META, PAYMENT_STATUS_META, getMasterActions, ACTIVE_STATUSES } from '@/features/bookings/statusMeta'
import { getPaymentBreakdown, getPaymentBreakdownLabel, getPaymentModeLabel } from '@/features/bookings/paymentBreakdown'
import { isPaymentsEnabled } from '@/lib/payments-enabled'
import { formatDateTime } from './utils'
import type { Booking } from '@/types/api'

// ── Layer 1: Display resolution ───────────────────────────────────────────

export interface StatusModel {
  statusLabel: string
  statusVariant: string
  statusExplain: string
  paymentStatusLabel?: string
  paymentStatusVariant?: string
  dateDisplay: string
  timeDisplay: string
  endTime: string
  bookingNumber?: string
  isActive: boolean
  showCancellationInfo: boolean
  cancellationMessage?: string
  showLateCancellation: boolean
  clientRequest?: string
}

export interface PaymentModel {
  showPayButton: boolean
  depositUrl?: string
  showPromo: boolean
  promoCode?: string
  promoDiscount?: number
  showBreakdown: boolean
  paymentModeLabel?: string
  breakdownLabel?: string
}

export function resolveStatusModel(booking: Booking): StatusModel {
  const { date, time } = formatDateTime(booking.startsAt)
  const endTime = new Date(booking.endsAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
  const isActive = ACTIVE_STATUSES.includes(booking.status)
  const paymentMeta = isPaymentsEnabled() && booking.paymentStatus
    ? PAYMENT_STATUS_META[booking.paymentStatus]
    : undefined

  // Offline Settlement Mode: the cancellation message hardcodes deposit /
  // free-cancellation-deadline language ("Бесплатная отмена до …", "Поздняя
  // отмена: депозит удерживается") regardless of the payments flag. Without
  // payments there is no deposit to forfeit, so the plate only confuses —
  // gate it (and the message it carries) on payments being enabled so no
  // consumer can surface the deposit text in Offline Settlement Mode.
  const showCancellationInfo = !!(booking.cancellation?.message && isActive && isPaymentsEnabled())

  return {
    statusLabel: BOOKING_STATUS_META[booking.status].label,
    statusVariant: BOOKING_STATUS_META[booking.status].variant,
    statusExplain: BOOKING_STATUS_META[booking.status].explain,
    paymentStatusLabel: paymentMeta?.label,
    paymentStatusVariant: paymentMeta?.variant,
    dateDisplay: date,
    timeDisplay: time,
    endTime,
    bookingNumber: booking.bookingNumber,
    isActive,
    showCancellationInfo,
    cancellationMessage: showCancellationInfo ? booking.cancellation?.message : undefined,
    showLateCancellation: booking.status === 'CANCELLED' && !!booking.lateCancellation,
    clientRequest: booking.clientRequest,
  }
}

export function resolvePaymentModel(booking: Booking, role: 'CLIENT' | 'MASTER'): PaymentModel {
  if (!isPaymentsEnabled()) {
    return {
      showPayButton: false,
      depositUrl: undefined,
      showPromo: false,
      promoCode: undefined,
      promoDiscount: undefined,
      showBreakdown: false,
      paymentModeLabel: undefined,
      breakdownLabel: undefined,
    }
  }

  const bookingPromo = booking.promo
  const hasPrice = !!(booking.service && booking.service.price > 0)

  return {
    showPayButton: role === 'CLIENT' && booking.paymentStatus === 'PENDING' && !!booking.depositConfirmationUrl,
    depositUrl: booking.depositConfirmationUrl ?? undefined,
    showPromo: !!bookingPromo,
    promoCode: bookingPromo?.code,
    promoDiscount: bookingPromo?.discountRubles,
    showBreakdown: hasPrice,
    paymentModeLabel: booking.paymentMode ? (getPaymentModeLabel(booking.paymentMode) ?? undefined) : undefined,
    breakdownLabel: hasPrice
      ? getPaymentBreakdownLabel(
          getPaymentBreakdown(booking.service.price, booking.paymentMode),
          bookingPromo?.discountRubles,
        )
      : undefined,
  }
}

// ── Layer 2: Action resolution ────────────────────────────────────────────

export interface ActionsModel {
  // CLIENT
  canCancel: boolean
  canReschedule: boolean
  rescheduleBlockedReason?: string
  canReview: boolean
  canTip: boolean
  hasTip: boolean
  canBookAgain: boolean
  // MASTER
  canConfirm: boolean
  canArrive: boolean
  canComplete: boolean
  canNoShow: boolean
  canMasterCancel: boolean
  showClientCard: boolean
  // Shared
  canChat: boolean
  unreadChatCount: number
  showCalendar: boolean
}

export function resolveActionsModel(booking: Booking, role: 'CLIENT' | 'MASTER'): ActionsModel {
  const masterActions = getMasterActions(booking.status)
  const isActive = ACTIVE_STATUSES.includes(booking.status)

  return {
    // CLIENT — reads backend truth from booking DTO
    canCancel: role === 'CLIENT' && !!booking.canCancel,
    canReschedule: role === 'CLIENT' && !!booking.canReschedule,
    rescheduleBlockedReason: role === 'CLIENT' && isActive && !booking.canReschedule
      ? booking.reschedule?.reasonBlockedMessage
      : undefined,
    canReview: role === 'CLIENT' && !!booking.canReview,
    canTip: role === 'CLIENT' && !!booking.canTip,
    hasTip: role === 'CLIENT' && !!booking.hasTip,
    canBookAgain: role === 'CLIENT' && !!booking.canBookAgain,
    // MASTER — reads from getMasterActions
    canConfirm: role === 'MASTER' && masterActions.includes('confirm'),
    canArrive: role === 'MASTER' && masterActions.includes('arrive'),
    canComplete: role === 'MASTER' && masterActions.includes('complete'),
    canNoShow: role === 'MASTER' && masterActions.includes('noShow'),
    canMasterCancel: role === 'MASTER' && masterActions.includes('cancel'),
    showClientCard: role === 'MASTER' && !!booking.client,
    // Shared
    canChat: !!booking.chatAvailable,
    unreadChatCount: booking.unreadChatCount ?? 0,
    showCalendar: booking.status !== 'CANCELLED',
  }
}
