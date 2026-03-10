/**
 * Bridge types — friendly aliases over auto-generated schema.
 *
 * Source: src/openapi.yaml  (committed, from Spring Boot springdoc-openapi)
 * Generated: src/types/api-generated.ts  (committed, run `npm run gen:api`)
 *
 * To update after backend DTO changes:
 *   npm run gen:schema   # needs running backend
 *   npm run gen:api      # offline, reads openapi.yaml
 *   # if new types added — add aliases below
 *   git add src/openapi.yaml src/types/api-generated.ts src/types/api.ts
 */

import type { components } from './api-generated'

// ─── Core entities ────────────────────────────────────────────────────────────

export type User                 = components['schemas']['UserDto']
export type TokenResponse        = components['schemas']['TokenResponseDto']
export type BookingBase           = components['schemas']['BookingDto']
export type Booking              = BookingBase & {
  canReschedule?: boolean
  reschedule?: RescheduleInfo
}
export type SlotDto              = components['schemas']['SlotDto']
export type Review               = components['schemas']['ReviewDto']
export type Subscription         = components['schemas']['SubscriptionDto']
export type Salon                = components['schemas']['SalonDto']

// ─── Master profile ───────────────────────────────────────────────────────────

export type MasterProfileSummary = components['schemas']['MasterProfileSummaryDto']
export type MasterProfile        = components['schemas']['MasterProfileDto']
export type MasterService        = components['schemas']['MasterServiceDto']
export type MasterSchedule       = components['schemas']['MasterScheduleDto']
export type PortfolioPhoto       = components['schemas']['PortfolioPhotoDto']

// ─── Trust & Stats ───────────────────────────────────────────────────────────

export type MasterTrust          = components['schemas']['MasterTrustDto']
export type MasterStats          = components['schemas']['MasterStatsDto']

// ─── Payments & earnings ──────────────────────────────────────────────────────

export type Earnings             = components['schemas']['EarningsDto']

// ─── Uploads ─────────────────────────────────────────────────────────────────

export type PresignedUrlResponse        = components['schemas']['PresignedUrlResponseDto']
export type TelegramLoginIntentResponse = components['schemas']['TelegramLoginIntentResponseDto']

// ─── Enums ────────────────────────────────────────────────────────────────────

export type PaymentStatus = NonNullable<components['schemas']['BookingDto']['paymentStatus']>
export type BookingStatus = components['schemas']['BookingDto']['status']

// ─── Vanity URLs ────────────────────────────────────────────────────────────

export type SlugCheck            = components['schemas']['SlugCheckDto']

// ─── Frontend-only (not in backend schema) ────────────────────────────────────

export type MasterSort = 'DEFAULT' | 'RATING' | 'POPULAR' | 'NEWEST'

export type SubscriptionPlan   = NonNullable<components['schemas']['SubscriptionDto']['plan']>
export type SubscriptionStatus = NonNullable<components['schemas']['SubscriptionDto']['status']>

// ─── Support Tickets (Batch 3) ──────────────────────────────────────────────

export type TicketType = 'COMPLAINT' | 'GENERAL'
export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED'
export type TicketCategory = 'PAYMENT' | 'NO_SHOW' | 'QUALITY' | 'LATENESS' | 'TECHNICAL' | 'SAFETY' | 'ACCOUNT' | 'OTHER'
export type TicketSeverity = 'STANDARD' | 'URGENT' | 'SAFETY'
export type TicketSource = 'BOOKING_DETAIL' | 'PROFILE' | 'DIRECT'
export type WaitingFor = 'SUPPORT' | 'USER' | 'NONE'

export interface SupportTicket {
  id: string
  authorId: string
  authorName: string | null
  authorRole: string
  bookingId: string | null
  type: TicketType
  status: TicketStatus
  category: TicketCategory
  severity: TicketSeverity
  source: TicketSource
  subject: string | null
  replyCount: number
  lastReplyAt: string | null
  lastReplyPreview: string | null
  lastReplyByRole: string | null
  waitingFor: WaitingFor
  hasUnreadStaffReply: boolean
  createdAt: string
  updatedAt: string
}

export interface TicketReply {
  id: string
  authorId: string
  authorName: string | null
  authorRole: string
  message: string
  isInternal: boolean
  createdAt: string
}

export interface TicketBookingSummary {
  id: string
  clientName: string | null
  masterName: string
  serviceTitle: string
  startsAt: string
  status: string
}

export interface TicketDetail {
  ticket: SupportTicket
  replies: TicketReply[]
  booking: TicketBookingSummary | null
}

// ─── Notification Inbox (Batch 4) ────────────────────────────────────────────

export type NotificationType =
  | 'BOOKING_CREATED' | 'BOOKING_CONFIRMED' | 'BOOKING_CANCELLED'
  | 'BOOKING_COMPLETED' | 'BOOKING_NO_SHOW' | 'AUTO_NO_SHOW'
  | 'REMINDER_24H' | 'REMINDER_1H'
  | 'REVIEW_CREATED' | 'REVIEW_REPLY'
  | 'TICKET_REPLY_ADDED' | 'TICKET_RESOLVED' | 'TICKET_REOPENED'
  | 'TIP_RECEIVED'
  | 'BOOKING_RESCHEDULED'

export type NotificationEntityType = 'BOOKING' | 'TICKET' | 'REVIEW' | 'PAYMENT'

export interface InboxNotification {
  id: string
  type: NotificationType
  title: string
  body: string
  entityId: string | null
  entityType: NotificationEntityType | null
  read: boolean
  createdAt: string
}

export interface UnreadCount {
  count: number
}

// ─── ApiResponse<T> ──────────────────────────────────────────────────────────
// Springdoc expands generics into concrete types (ApiResponseBookingDto etc).
// We keep this as a generic wrapper for API client typing.

// ─── Favorites (Batch 8) ─────────────────────────────────────────────────────

export interface FavoriteMasterCard {
  master: MasterProfileSummary
  lastBookedServiceTitle: string | null
  lastBookedServiceId: string | null
  lastBookedAt: string | null
  completedBookingsCount: number
  canBookAgain: boolean
  favoritedAt: string
}

export interface ViewerContext {
  isFavorite: boolean
  lastBookedServiceTitle: string | null
  lastBookedServiceId: string | null
  lastBookedAt: string | null
  completedBookingsCount: number
  canBookAgain: boolean
}

// ─── Tips (Batch 6) ─────────────────────────────────────────────────────────

export interface TipResult {
  paymentId: string
  confirmationUrl: string | null
  status: string
  amountRubles: number
}

// ─── Reschedule (Batch 9) ───────────────────────────────────────────────────

export type ReschedulePaymentAction = 'NONE' | 'REFUNDED_AND_RECHARGED' | 'RETAINED_AND_RECHARGED'

export interface RescheduleResult {
  newBooking: Booking
  paymentAction: ReschedulePaymentAction
  depositMessage: string
  refundExpected: boolean
  requiresNewDeposit: boolean
}

export interface RescheduleInfo {
  canRescheduleFree: boolean
  freeUntil: string | null
  message: string
  reasonBlocked: string | null
  reasonBlockedMessage: string | null
}

// ─── ApiResponse<T> ──────────────────────────────────────────────────────────
// Springdoc expands generics into concrete types (ApiResponseBookingDto etc).
// We keep this as a generic wrapper for API client typing.

export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T
  message?: string
  error?: string
  errorCode?: string
}
