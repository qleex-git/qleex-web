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

/**
 * Extended with `uiState` until the next `npm run gen:schema` regenerates
 * UserDto (V67 added `users.ui_state` JSONB column + PATCH /me/ui-state).
 * Once regen runs the OpenAPI schema will carry `uiState` natively and this
 * intersection becomes redundant — keep the alias type, drop the intersect.
 */
export type User = components['schemas']['UserDto'] & {
  /** Per-account UI dismissals + preferences. Forward-compatible — backend
   *  can add keys without FE regen; useUiState's Zod schema is `.passthrough()`. */
  uiState?: Record<string, unknown>
}

/**
 * Two-stage registration flow (`app.auth.split-consent.enabled=true`):
 * verify endpoints may return a `result: "registration_pending"` shape
 * instead of the regular authenticated tokens. Widening here until the
 * next `npm run gen:schema` regen picks up `AuthVerifyResponseDto`.
 */
export type PendingRegistration = {
  pendingToken: string
  expiresInSeconds: number
}
/**
 * T2.4 — present on a `registration_pending` verify response when the phone matches an off-platform
 * record a master logged. Drives the «Вы [имя]?» plate. Privacy-minimised by the backend: first name
 * + booking count only (never the master / services) until the user confirms. Widen until regen.
 */
export type ClaimableStub = {
  name?: string | null
  bookingCount: number
}
export type TokenResponse        = components['schemas']['TokenResponseDto'] & {
  /** "authenticated" | "registration_pending" — discriminator field. */
  result?: 'authenticated' | 'registration_pending'
  /** Present iff result === "registration_pending". */
  pendingRegistration?: PendingRegistration
  /** Server-driven next-step hint: "consent" | "name" | "home". */
  next?: 'consent' | 'name' | 'home'
  /** T2.4 — present iff a claimable off-platform record matched this phone (PHONE signup only). */
  claimableStub?: ClaimableStub
}
export type CreateBookingDto     = components['schemas']['CreateBookingDto']
export type UpsertMasterProfileDto = components['schemas']['UpsertMasterProfileDto'] & {
  // V83 «шаг записи». Optional and preserve-on-omit server-side: omitting it (or
  // sending null) leaves the stored value alone, like bufferMinutes /
  // minAdvanceMinutes. Only 5/10/15/20/30/60 are accepted — anything else 400s.
  // Manual widening until the next `npm run gen:schema` (needs a live backend).
  slotStepMinutes?: number
}
// unreadChatCount, chatAvailable, chatWritable, overdue are now in generated BookingDto.
// Nullable Kotlin fields not reflected by Springdoc (sends null, not absent) still need
// explicit `| null` widening here (Springdoc Kotlin nullable gotcha).
export type Booking              = components['schemas']['BookingDto'] & {
  chatWritableUntil?: string | null
  salonMasterId?: string | null
  salonMasterName?: string | null
  arrivedAt?: string | null
  elapsedMinutes?: number | null
  // T0.3 — booking origin (DIRECT/SEARCH/WALK_IN/RECURRING/SALON/…); widen until openapi regenerates.
  source?: string | null
  // Phase 5 privacy-gated geo fields — null when booking is PENDING/CANCELLED/NO_SHOW.
  master: components['schemas']['BookingDto']['master'] & {
    address?: string | null
    latitude?: number | null
    longitude?: number | null
    shortAddress?: string | null
    landmark?: string | null
    accessNotes?: Record<string, unknown> | null
    precisionLevel?: 'EXACT' | 'GENERALIZED' | 'AREA' | 'NONE'
  }
}
export type SlotDto              = components['schemas']['SlotDto']
export type Review               = components['schemas']['ReviewDto']
export type Salon                = components['schemas']['SalonDto'] & {
  description?: string | null
  deletionRequestedAt?: string | null
  deletionFinalizedAt?: string | null
  isActive?: boolean
  // Phase 3 geo fields — widen until openapi.yaml re-generates.
  address?: string | null
  shortAddress?: string | null
  city?: string | null
  latitude?: number | null
  longitude?: number | null
  precisionLevel?: 'EXACT' | 'GENERALIZED' | 'AREA' | 'NONE'
  geoSource?: 'MANUAL' | 'BROWSER' | 'GEOCODER' | 'IMPORT' | null
  geoUpdatedAt?: string | null
  landmark?: string | null
  confidence?: number | null
  accessNotes?: Record<string, unknown> | null
}

/** Карточка салона в публичном каталоге (GET /public/salons). */
export type SalonListing = components['schemas']['SalonListingDto']

// ─── Master profile ───────────────────────────────────────────────────────────

// Extend generated type with volatile enrichment fields (Springdoc Kotlin nullable gotcha)
export type MasterProfileSummary = components['schemas']['MasterProfileSummaryDto'] & {
  nextSlotAt?: string
  timezone?: string
  distanceKm?: number
  // Chat-reply responsiveness (gated ≥5 samples). Native after the next OpenAPI regen.
  chatResponseMinutes?: number
  latitude?: number
  longitude?: number
  // Location OS (Phase 2+). Once openapi.yaml re-generates these become part of
  // the base schema; until then they widen the bridge type for new UI.
  precisionLevel?: 'EXACT' | 'GENERALIZED' | 'AREA' | 'NONE'
  shortAddress?: string
  landmark?: string | null
  confidence?: number | null
  // Tiered search (category+q): 1 service-name match, 2 same-city category, 3 other city.
  // Becomes native after the next OpenAPI regen.
  matchTier?: number | null
  // Up to a few public portfolio image URLs for the mobile card carousel. Omitted
  // (undefined) when the master has no public photos → card shows the gradient
  // placeholder. Becomes native after the next OpenAPI regen.
  portfolioPreview?: string[]
}
/** Paginated slot-accurate availability catalog (GET /public/masters/availability). */
export type MasterCatalogPage = components['schemas']['MasterCatalogPage'] & {
  items: MasterProfileSummary[]
}
export type MasterProfile        = components['schemas']['MasterProfileDto'] & {
  profileType?: 'INDIVIDUAL' | 'SALON_OWNER'
  chatResponseMinutes?: number
  deletionRequestedAt?: string | null
  deletionFinalizedAt?: string | null
  // NB: the own-profile self-pause flag is `active` (from MasterProfileDto, @JsonProperty("active")),
  // NOT `isActive` — that key only exists on AdminMasterProfileDto. Don't re-add an `isActive?` here.
  // Location OS (Phase 2+) — see comment above.
  precisionLevel?: 'EXACT' | 'GENERALIZED' | 'AREA' | 'NONE'
  shortAddress?: string
  accessNotes?: Record<string, string | null> | null
  landmark?: string | null
  confidence?: number | null
  // Address moderation grade (Phase 1 BE). Owner/admin view only; public view
  // is always VERIFIED. OpenAPI regen will subsume this.
  addressVerification?: 'VERIFIED' | 'NEEDS_VERIFICATION'
  // Profile moderation (admin approval before public). Populated ONLY on the
  // master's own private endpoint (GET /app/masters/me); nulled on the public
  // path. OpenAPI regen will subsume these.
  moderationStatus?: 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'BLOCKED'
  moderationReasonCategory?: string | null
  moderationReasonNote?: string | null
  // V41 — tax status declaration. OpenAPI snapshot regen will subsume these
  // once the next gen:schema run lands; manual extension keeps the master-
  // signup wizard typed in the meantime.
  taxStatus?: 'NOT_SET' | 'NPD' | 'IP' | 'OOO'
  innMasked?: string
  innVerified?: boolean
  taxStatusDeclaredAt?: string | null
  // feature #13 — anti-burnout daily booking cap (null = no limit). Owner-view only (nulled on
  // the public path, backend-side). Native after the next OpenAPI regen.
  maxBookingsPerDay?: number | null
  // V83 «шаг записи» — minutes between two candidate slot starts (5/10/15/20/30/60, default 15).
  // Always a number on GET /app/masters/me; nulled on the public/generalised view exactly like
  // maxBookingsPerDay. Manual widening until the next `npm run gen:schema` (needs a live backend).
  slotStepMinutes?: number | null
  // Slot-generation strategy, same endpoint as slotStepMinutes and same owner-view-only nulling.
  // FIXED = even grid from the window start (the step applies); PACKED = candidates anchored on the
  // ends of existing bookings + buffer (the step is NOT read). Manual widening until gen:schema.
  slotType?: SlotType | null
}

/**
 * Slot-generation strategy. Wire-level literals; never rendered — see
 * `SlotStepSelector` for the master-facing wording.
 */
export type SlotType = 'FIXED' | 'PACKED'

/** Body of `PUT /app/masters/me/slot-step` and `PUT /app/salons/me/salon-masters/{id}/slot-step`. */
export interface UpdateSlotStepRequest {
  /** REQUIRED — 5/10/15/20/30/60. Missing / null / off-list is a 400, not a no-op. */
  slotStepMinutes: number
  /** Optional — omitted leaves the stored strategy alone. Unknown value is a 400. */
  slotType?: SlotType
}
export type MasterService        = components['schemas']['MasterServiceDto']
export type MasterSchedule       = components['schemas']['MasterScheduleDto']
export type PortfolioPhoto       = components['schemas']['PortfolioPhotoDto']
export type ServiceVariant       = components['schemas']['ServiceVariantDto']

// ─── Trust & Stats ───────────────────────────────────────────────────────────

export type MasterTrust          = components['schemas']['MasterTrustDto']
export type MasterStats          = components['schemas']['MasterStatsDto']

// ─── Payments & earnings ──────────────────────────────────────────────────────

export type Earnings             = components['schemas']['EarningsDto']
export type FeeStatus            = components['schemas']['FeeStatusDto']
export type PayoutDto            = components['schemas']['PayoutDto']
export type PayoutSettingsDto    = components['schemas']['PayoutSettingsDto']
export type PayoutSummaryDto     = components['schemas']['PayoutSummaryDto']
export type UpdatePayoutSettings = components['schemas']['UpdatePayoutSettingsDto']
export type PagePayoutDto        = components['schemas']['PagePayoutDto']
export type RevenueByDay         = components['schemas']['RevenueByDayDto']

// ─── Uploads ─────────────────────────────────────────────────────────────────

export type PresignedUrlResponse        = components['schemas']['PresignedUrlResponseDto']
export type TelegramLoginIntentResponse = components['schemas']['TelegramLoginIntentResponseDto']

// ─── Enums ────────────────────────────────────────────────────────────────────

export type PaymentStatus = NonNullable<components['schemas']['BookingDto']['paymentStatus']>
export type BookingStatus = components['schemas']['BookingDto']['status']
export type PaymentMode = NonNullable<components['schemas']['BookingDto']['paymentMode']>

// ─── Vanity URLs ────────────────────────────────────────────────────────────

export type SlugCheck            = components['schemas']['SlugCheckDto']

// ─── CRM (T2-4) ────────────────────────────────────────────────────────────────

export type ClientNote           = components['schemas']['ClientNoteDto'] & {
  formula?: string | null
  formulaUpdatedAt?: string | null
}
export type CrmTag               = components['schemas']['TagDto']
export type MasterClient         = components['schemas']['MasterClientDto'] & {
  smartLabels?: string[]
  hasFormula?: boolean
  lastSalonMasterName?: string | null
  /** Most-recent COMPLETED service id — preselected by «Записать» (added BE-side; not yet in codegen). */
  lastServiceId?: string | null
}

// ─── Retention / «Возврат клиентов» (Батч 3 — not yet in codegen) ─────────────
/** Master win-back dashboard summary. Money in RUBLES. */
export interface RetentionSummary {
  periodDays: number
  recoveredRubles: number
  recoveredCount: number
  sentCount: number
  atRiskCount: number
}
/** Result of a one-tap manual win-back send. */
export interface RemindResult {
  sent: number
  skipped: number
  skipReasons: Record<string, number>
}
export type BirthdayItem         = components['schemas']['BirthdayDto']

export type ClientSegment = 'NEW' | 'RETURNING' | 'LOYAL' | 'LAPSED'
export type ClientRiskLevel = 'LOW' | 'MEDIUM' | 'HIGH'
export type ClientSort = 'LAST_VISIT_DESC' | 'NAME_ASC' | 'SPEND_DESC' | 'RATING_DESC'

// ─── Frontend-only (not in backend schema) ────────────────────────────────────

export type AnyMasterSlot = components['schemas']['AnyMasterSlotDto']

export type MasterSort = 'DEFAULT' | 'RATING' | 'POPULAR' | 'NEWEST' | 'DISTANCE' | 'EARLIEST_AVAILABLE'
// Taxonomy v2 (2026-06-10) — mirrors backend ServiceCategory.kt. The canonical
// frontend module (labels/icons/order) is src/lib/categories.tsx.
export type ServiceCategory =
  | 'HAIRCUTS' | 'COLORING' | 'MANICURE' | 'PEDICURE' | 'BROWS' | 'LASHES'
  | 'MAKEUP' | 'MASSAGE' | 'COSMETOLOGY' | 'HAIR_REMOVAL' | 'TATTOO' | 'OTHER'

// ─── Support Tickets (Batch 3) ──────────────────────────────────────────────

export type SupportTicket        = components['schemas']['SupportTicketDto']
export type TicketReply          = components['schemas']['TicketReplyDto']
export type TicketBookingSummary = components['schemas']['TicketBookingSummaryDto']
export type TicketDetail         = components['schemas']['TicketDetailDto']

export type TicketType     = NonNullable<SupportTicket['type']>
export type TicketStatus   = NonNullable<SupportTicket['status']>
export type TicketCategory = NonNullable<SupportTicket['category']>
export type TicketSeverity = NonNullable<SupportTicket['severity']>
export type TicketSource   = NonNullable<SupportTicket['source']>
export type WaitingFor     = NonNullable<SupportTicket['waitingFor']>

// ─── Notification Inbox (Batch 4) ────────────────────────────────────────────

export type InboxNotification    = components['schemas']['InboxNotificationDto']
export type UnreadCount          = components['schemas']['UnreadCountDto']

export type NotificationType     = NonNullable<InboxNotification['type']> | 'REBOOK_REMINDER' | 'WAITLIST_AVAILABLE'
export type NotificationEntityType = NonNullable<InboxNotification['entityType']> | 'MASTER' | 'WAITLIST' | 'CHAT_THREAD'

// ─── Favorites (Batch 8) ─────────────────────────────────────────────────────

export type FavoriteMasterCard   = components['schemas']['FavoriteMasterCardDto']
export type ViewerContext        = components['schemas']['ViewerContextDto']

// ─── Tips (Batch 6) ─────────────────────────────────────────────────────────

export type TipResult            = components['schemas']['TipResultDto']

// ─── Reschedule (Batch 9) ───────────────────────────────────────────────────

export type RescheduleResult     = components['schemas']['RescheduleResultDto']
export type RescheduleInfo       = components['schemas']['RescheduleInfoDto']
export type ReschedulePaymentAction = NonNullable<RescheduleResult['paymentAction']>

// ─── Saved Payment Methods (Batch 10) ─────────────────────────────────────

export type SavedPaymentMethod   = components['schemas']['SavedPaymentMethodDto']
export type BindCardResponse     = components['schemas']['BindCardResponseDto']
export type BindingStatus        = components['schemas']['BindingStatusDto']
export type TrustedDevice        = components['schemas']['TrustedDeviceDto']

// ─── Promo Codes (Batch 1) ──────────────────────────────────────────────────

export type PromoValidationResult = components['schemas']['PromoValidationResultDto']

export interface UserPromoCode {
  id: string
  code: string
  type: string
  typeLabel: string
  discountLabel: string
  minOrderRubles: number
  validUntil?: string
  usedAt?: string
  availability: string
  canApplyNow: boolean
}

export interface BookingPromo {
  code: string
  discountRubles: number
  promoCodeId: string
}

// ─── Intake Forms (T4-7) ────────────────────────────────────────────────

export type IntakeForm = components['schemas']['IntakeFormDto']
export type IntakeQuestion = components['schemas']['IntakeQuestionDto']
export type IntakeQuestionType = NonNullable<components['schemas']['IntakeQuestionDto']['type']>
export type IntakeAnswer = components['schemas']['IntakeAnswerDto']
export type IntakeResponse = components['schemas']['IntakeResponseDto']
export type ReviewPhoto = components['schemas']['ReviewPhotoDto']

// ─── Gift Cards & Packages (T4-6) ────────────────────────────────────────

export type GiftCard = components['schemas']['GiftCardDto']
export type GiftCardStatus = NonNullable<components['schemas']['GiftCardDto']['status']>
export type GiftCardCheckResult = components['schemas']['GiftCardCheckResultDto']
export type ServicePackage = components['schemas']['ServicePackageDto']
export type ClientPackage = components['schemas']['ClientPackageDto']
export type ClientPackageStatus = NonNullable<components['schemas']['ClientPackageDto']['status']>

// ─── Visit Photos (T4-4) ────────────────────────────────────────────────

export type VisitPhoto = components['schemas']['VisitPhotoDto']
export type VisitPhotoType = NonNullable<components['schemas']['VisitPhotoDto']['type']>

// ─── Time Blocks (T4-3) ─────────────────────────────────────────────────

export type TimeBlock = components['schemas']['TimeBlockDto']

// ─── Schedule Exceptions (T1-1) ──────────────────────────────────────────

export type ScheduleExceptionType = 'DAY_OFF' | 'CUSTOM_HOURS'
// FULLY_BOOKED — working day whose per-master daily cap (feature #13) is reached; treat as
// non-bookable like CLOSED, but surface it distinctly ("занято" vs "выходной").
export type DayAvailabilityStatus = 'OPEN' | 'CLOSED' | 'FULLY_BOOKED'

export interface ScheduleException {
  id: string
  date: string
  type: ScheduleExceptionType
  startTime?: string
  endTime?: string
  note?: string
}

export interface CreateScheduleExceptionRequest {
  date: string
  type: ScheduleExceptionType
  startTime?: string
  endTime?: string
  note?: string
}

// ─── Recurring breaks (T1.5) ─────────────────────────────────────────────

export type WeekdayKey = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY'

/** A recurring weekly break window (e.g. MONDAY 13:00–14:00 lunch). Times are "HH:mm"/"HH:mm:ss". */
export interface RecurringBreak {
  id: string
  dayOfWeek: WeekdayKey
  startTime: string
  endTime: string
  note?: string | null
}

/** Create a break across one or more weekdays in one request (lunch Mon–Fri). Times sent as "HH:mm". */
export interface CreateRecurringBreakRequest {
  daysOfWeek: WeekdayKey[]
  startTime: string
  endTime: string
  note?: string
}

export interface SetVacationRequest {
  vacationStart?: string
  vacationEnd?: string
}

export interface SetVacationResult {
  profile: MasterProfile
  affectedBookingsCount: number
}

export interface DayAvailability {
  date: string
  status: DayAvailabilityStatus
}

// ─── Waitlist (T3-5) ─────────────────────────────────────────────────────────

export type WaitlistEntryStatus = 'ACTIVE' | 'OFFERED' | 'BOOKED' | 'EXPIRED' | 'CANCELLED'

export interface WaitlistEntry {
  id: string
  masterId: string
  masterDisplayName: string
  serviceId: string
  serviceName: string
  desiredDate: string
  desiredTimeFrom?: string
  desiredTimeTo?: string
  status: WaitlistEntryStatus
  offerExpiresAt?: string
  createdAt: string
}

export interface AddToWaitlistRequest {
  masterId: string
  serviceId: string
  desiredDate: string
  desiredTimeFrom?: string
  desiredTimeTo?: string
}

// T2.1 — outcome of a master-initiated "offer the idle gap to the queue" (mirrors ManualOfferResultDto).
export type ManualOfferStatus = 'OFFERED' | 'NO_MATCH' | 'OFFER_PENDING' | 'PAST_DATE' | 'DISABLED'
export interface ManualOfferResult {
  status: ManualOfferStatus
  offeredClientName?: string
}

// T2.1 — master-facing view of one queue entry (mirrors backend MasterWaitlistEntryDto): the master
// sees WHO is waiting (clientName/avatar) + their FIFO position; phone/email are intentionally absent.
export interface MasterWaitlistEntry {
  id: string
  position: number
  clientId: string
  clientName?: string
  clientAvatarUrl?: string
  serviceId: string
  serviceName: string
  desiredDate: string
  desiredTimeFrom?: string
  desiredTimeTo?: string
  status: WaitlistEntryStatus
  offerExpiresAt?: string
  createdAt: string
}

// ─── Calendar sync (T2.2) ────────────────────────────────────────────────────

export type CalendarProvider = 'YANDEX_360' | 'APPLE_ICLOUD' | 'GOOGLE' | 'GENERIC_CALDAV'
export type CalendarPiiLocality = 'RU_RESIDENT' | 'FOREIGN'
export type CalendarSyncDirection = 'PULL' | 'PUSH' | 'BOTH'
export type CalendarSyncStatus = 'ACTIVE' | 'ERROR' | 'DISABLED'

export interface CalendarSyncAccount {
  id: string
  provider: CalendarProvider
  piiLocality: CalendarPiiLocality
  direction: CalendarSyncDirection
  status: CalendarSyncStatus
  caldavUrl?: string
  username?: string
  lastSyncedAt?: string
  lastError?: string
}

export interface ConnectCalendarRequest {
  provider: CalendarProvider
  caldavUrl?: string
  username?: string
  secret: string
  // The connect form always selects a direction (default BOTH) → required FE-side for type-safety,
  // even though the BE DTO defaults it.
  direction: CalendarSyncDirection
}

export interface CalendarPullOutcome {
  status: CalendarSyncStatus
  inserted: number
  updated: number
  deleted: number
  skipped: number
  error?: string
}

// ─── Push Notifications (T3-2) ──────────────────────────────────────────────

export interface ChannelPreference {
  enabled: boolean
  available: boolean
  editable: boolean
  contactMasked: string | null
}

/**
 * Stage 5 — the six SuppressionCategory values surfaced by the backend.
 * `true` means "enabled / not opted-out", `false` means the user opted out
 * (no marketing/soft notifications in that category).
 */
export type SuppressionCategory =
  | 'REBOOK_REMINDERS'
  | 'DAILY_SUMMARY'
  | 'BIRTHDAY_MESSAGES'
  | 'AFTERCARE_TIPS'
  | 'ABANDONED_BOOKING'
  | 'PROMO_CAMPAIGNS'

export interface QuietHours {
  /** HH:mm 24-hour format. */
  start: string
  end: string
  /** IANA tz id (e.g. "Europe/Moscow"). */
  timezone: string
}

export interface NotificationPreferences {
  telegram: ChannelPreference
  email: ChannelPreference
  sms: ChannelPreference
  push: ChannelPreference
  /** Legacy mirror of `categories.REBOOK_REMINDERS`. */
  rebookReminders: boolean
  /** Null when the user has no quiet-hours window set. */
  quietHours: QuietHours | null
  /**
   * Per-category opt-out state. Backend currently surfaces all six
   * SuppressionCategory keys, but consumers should defend against
   * missing keys (treat `undefined` as `true` / enabled — matches the
   * "no opt-out row → no opt-out" semantic).
   */
  categories: Partial<Record<SuppressionCategory, boolean>>
}

export interface UpdateNotificationPreferences {
  email?: boolean
  sms?: boolean
  push?: boolean
  /** Legacy — overridden by `categories.REBOOK_REMINDERS` when both sent. */
  rebookReminders?: boolean
  /** Non-null = set/replace quiet-hours window. */
  quietHours?: QuietHours
  /** Explicit signal to unset quiet-hours; pairs with quietHours=null/absent. */
  clearQuietHours?: boolean
  /** Partial update — only the categories present in the map are touched. */
  categories?: Partial<Record<SuppressionCategory, boolean>>
}

export interface VapidPublicKey {
  publicKey: string
}

export interface PushEndpointInfo {
  id: string
  platform: string
  deviceLabel: string | null
  userAgent: string | null
  status: string
  createdAt: string
  isCurrentBrowser: boolean
}

export interface RegisterPushEndpoint {
  endpoint: string
  keys?: { p256dh: string; auth: string }
  deviceLabel?: string
}

// ─── Chat (T3-3) ──────────────────────────────────────────────────────────────

export interface ChatMessage {
  id: string
  senderId: string
  senderName: string | null
  senderRole: string
  isMe: boolean
  message: string
  messageType: string
  // M3+: 'ALL' | 'MASTER_ONLY' | 'CLIENT_ONLY'. Server already filters per viewer;
  // the field lets the client render system cards and gate them defensively.
  visibility?: string
  // C2: inline-action discriminator on SYSTEM auto-cards: 'REVIEW_REQUEST' | 'REBOOK'. Null otherwise.
  systemAction?: string | null
  // Echoed for messages I originated — lets the client reconcile its optimistic copy.
  clientMessageId?: string | null
  // M6 — photo attachment (messageType === 'IMAGE').
  attachmentUrl?: string | null
  attachmentWidth?: number | null
  attachmentHeight?: number | null
  createdAt: string
}

/**
 * One conversation row in the unified chat inbox. A row is EITHER a booking thread
 * (bookingId + serviceName/bookingStatus/startsAt set) OR a relationship/pair-chat
 * thread (those four null). Booking conversations are still never merged by peer.
 */
export interface ChatInboxRow {
  threadId: string
  /** Null for a relationship (pair-chat) thread — address it by threadId instead. */
  bookingId: string | null
  peerId: string
  peerName: string | null
  peerAvatarUrl: string | null
  /** Null for a pair-chat thread (no booking) — the service/status line is then omitted. */
  serviceName: string | null
  bookingStatus: string | null
  startsAt: string | null
  lastMessagePreview: string | null
  lastMessageAt: string | null
  lastMessageIsMine: boolean
  unreadCount: number
  chatWritable: boolean
  muted?: boolean
  pinned?: boolean
  blocked?: boolean
}

export interface ChatInboxPage {
  rows: ChatInboxRow[]
  hasMore: boolean
}

export interface ChatThreadInfo {
  threadId: string
  /** Null for a relationship (pair-chat) thread. */
  bookingId: string | null
  chatAvailable: boolean
  chatWritable: boolean
  chatWritableUntil: string | null
  chatClosed: boolean
  unreadCount: number
  /** Peer's last-read time — a message of mine with createdAt <= this is read (✓✓). */
  peerLastReadAt?: string | null
  /** Pair-level block active — input disabled, banner shown. */
  blocked?: boolean
}

export interface ChatMessagesResponse {
  messages: ChatMessage[]
  threadInfo: ChatThreadInfo
}

/**
 * Result of opening (or continuing) a direct pair-chat from a client card. Carries the
 * resolved threadId so the FE switches from clientId-addressing (initiate) to
 * threadId-addressing (read/reply), plus the just-sent message.
 */
export interface OpenDirectChatResult {
  threadId: string
  message: ChatMessage
}

// ─── Master Analytics ────────────────────────────────────────────────────────

export interface MasterAnalyticsDashboard {
  meta: { generatedAt: string; periodFrom: string; periodTo: string }
  totalBookings: number
  completedBookings: number
  completionRate: number | null
  deltaBookings: number | null
  deltaCompletionRate: number | null
  gmvKopecks: number
  deltaGmvPercent: number | null
  // #11 — истинная маржа: COGS списанных материалов за период + (gmv − COGS). 0 when inventory is off.
  materialCostKopecks: number
  marginKopecks: number
  uniqueClients: number
  avgRating: number | null
  reviewCount: number
  deltaAvgRating: number | null
  bookingTimeline: Array<{ date: string; value: number }>
  revenueTimeline: Array<{ date: string; value: number }>
  lifetimeRepeatClientRate: number | null
}

export interface MasterServiceBreakdown {
  meta: { generatedAt: string; periodFrom: string; periodTo: string }
  services: Array<{
    serviceId: string
    name: string
    bookings: number
    completed: number
    cancelled: number
    revenueKopecks: number
    // #11 — per-service COGS + маржа (revenue − COGS). 0 when inventory is off.
    materialCostKopecks: number
    marginKopecks: number
    avgRating: number | null
    completionRate: number | null
  }>
}

export interface MasterPeakTimes {
  meta: { generatedAt: string; periodFrom: string; periodTo: string }
  peakHours: Array<{ hour: number; count: number }>
  peakDays: Array<{ day: string; count: number }>
}

export type MasterOps = components['schemas']['MasterOpsDto']

// ─── Master Inventory (#11) ─────────────────────────────────────────────────
// Money in kopecks (₽ = kopecks/100; material cost can be sub-ruble). Quantity in
// milliunits (unit = milliunits/1000). Integer-precise wire format (no float).
// NB: Jackson 3.x keeps the `is` prefix — the wire field is `isActive` (confirmed
// against the generated InventoryItemDto), unlike older Kotlin DTOs (e.g. `active`).

export interface InventoryItem {
  id: string
  name: string
  unit: string
  unitCostKopecks: number
  stockMilliunits: number
  lowStockThresholdMilliunits: number | null
  lowStock: boolean
  isActive: boolean
}

export interface UpsertInventoryItem {
  name: string
  unit: string
  unitCostKopecks: number
  stockMilliunits: number
  lowStockThresholdMilliunits?: number | null
}

export interface ServiceMaterial {
  inventoryItemId: string
  name: string
  unit: string
  quantityMilliunits: number
}

export interface ServiceMaterialLine {
  inventoryItemId: string
  quantityMilliunits: number
}

// ─── Client-base import (T1.2) — gated by backend app.clients.import.enabled ──
// Hand-written (not yet in the generated OpenAPI). Mirrors the backend ImportPreviewDto /
// ImportPreviewRowDto / ImportResultDto / ImportRevertResultDto. `name`/`phone`/`email` are
// nullable on the wire (String?); `mappedColumns` is a Set<String> → JSON array.

export type ClientImportRowAction =
  | 'CREATE' | 'LINK_EXISTING' | 'SKIP' | 'DUPLICATE_IN_FILE' | 'VISIT_ADD' | 'VISIT_DUPLICATE'

export interface ClientImportRow {
  rowNumber: number
  name: string | null
  phone: string | null
  email: string | null
  action: ClientImportRowAction
  existingClientId: string | null
  degraded: boolean
  issues: string[]
  /** Fuzzy match on the name — a hint for the master, never an automatic link. */
  similarClientId: string | null
  similarClientName: string | null
}

export interface ClientImportPreview {
  totalRows: number
  truncated: boolean
  mappedColumns: string[]
  toCreate: number
  toLink: number
  toSkip: number
  degraded: number
  rows: ClientImportRow[]
  sheetIndex: number
  headerRow: number
  /** Tag names in the file this master does not have yet — offered with an opt-in checkbox. */
  newTags: string[]
  /** File-level problems to show BEFORE committing (e.g. the run would exceed a per-master cap). */
  warnings: string[]
  mode: ImportMode
}

// ─── Import mapping (Phase 1) ───────────────────────────────────────────────
// The automatic guess is best-effort by construction: no Russian beauty CRM documents the column
// layout of its EXPORT, so an unrecognised header is normal. `/inspect` returns the file's shape and
// the master corrects it; ImportMapping is that correction, sent back with preview and commit.

export type ImportColumn =
  | 'NAME' | 'LAST_NAME' | 'MIDDLE_NAME' | 'PHONE' | 'PHONE_EXTRA' | 'EMAIL' | 'BIRTHDAY'
  | 'GENDER' | 'DISCOUNT' | 'CARD' | 'TAGS' | 'NOTE' | 'VISIT_DATE' | 'SERVICE' | 'SPEND' | 'VISITS'

/** Write-side switches, sent alongside the mapping. Mirrors the backend ImportOptions defaults. */
export type ImportMode = 'CLIENTS' | 'VISITS'

export interface ImportOptions {
  /** What the file is: one row per client, or one row per visit. */
  mode?: ImportMode
  /** Create the tags found in the file. OFF by default — an opt-in checkbox in the preview step. */
  createTags?: boolean
  /** Enrich clients the master already has instead of only counting them. */
  updateExisting?: boolean
  /** Let file values replace data the master already has. OFF by default. */
  overwriteExisting?: boolean
  /** Row numbers the master unticked in the preview — enforced server-side, not just in the UI. */
  excludedRows?: number[]
}

export interface ImportMapping {
  sheetIndex?: number
  headerRow?: number
  /** File column index → canonical field. An index left out is simply not imported. */
  columns?: Record<number, ImportColumn>
}

export interface ClientImportInspectSheet {
  index: number
  name: string
  rowCount: number
}

export interface ClientImportInspectColumn {
  index: number
  header: string
  samples: string[]
  autoMapped: ImportColumn | null
}

export interface ClientImportField {
  value: ImportColumn
  label: string
}

export interface ClientImportInspect {
  format: 'CSV' | 'XLSX' | 'VCARD' | 'GOOGLE_CONTACTS' | 'MANUAL'
  sheets: ClientImportInspectSheet[]
  sheetIndex: number
  headerRow: number
  headerRowCandidates: number[]
  columns: ClientImportInspectColumn[]
  autoMapping: Record<number, ImportColumn>
  fields: ClientImportField[]
  /** False when neither name nor phone was recognised — the UI must require a manual mapping. */
  mappable: boolean
  /** vCard carries no columns — the wizard skips the mapping step. */
  columnMappingSupported: boolean
  /** Echoes the mode this shape was read for; `fields` is filtered to what that mode can use. */
  mode: ImportMode
}

export interface ClientImportResult {
  batchId: string
  created: number
  linked: number
  skippedExistingAccount: number
  skippedDuplicateInFile: number
  skippedEmpty: number
  /** Existing clients whose card gained data from the file. */
  updated: number
  tagsCreated: number
  tagsAssigned: number
  /** Tag names the per-master cap refused to create. */
  tagsSkippedByCap: string[]
  visitsCreated: number
  /** Aggregate history rows replaced by the detailed visits in this import. */
  aggregatesReplaced: number
  mode: ImportMode
  /** Rows the master unticked — deliberately not imported. */
  excluded: number
}

export interface ClientImportRevertResult {
  batchId: string
  deleted: number
  skipped: number
  alreadyReverted: boolean
  /** Imported visits removed — separate from `deleted` (clients), which a VISITS batch never has. */
  visitsDeleted: number
}

// ─── Salon Dashboard ────────────────────────────────────────────────────────

export interface SalonDashboardStats {
  meta: { generatedAt: string; periodFrom: string; periodTo: string; comparisonPeriodFrom: string | null; comparisonPeriodTo: string | null }
  activeMasterCount: number
  totalBookings: number
  completedBookings: number
  completionRate: number | null
  noShowCount: number
  deltaBookingsPercent: number | null
  deltaGmvPercent: number | null
  gmvKopecks: number
  platformFeeKopecks: number
  uniqueClients: number
  avgRating: number | null
  reviewCount: number
  bookingTimeline: Array<{ date: string; value: number }>
  revenueTimeline: Array<{ date: string; value: number }>
  masters: SalonMasterStatsRow[]
}

export interface SalonMasterStatsRow {
  salonMasterId: string
  displayName: string
  avatarUrl: string | null
  totalBookings: number
  completedBookings: number
  completionRate: number | null
  gmvKopecks: number
  avgRating: number | null
  reviewCount: number
  uniqueClients: number
}

// ─── Salon Master Detail Stats ──────────────────────────────────────────────

export interface SalonMasterDetailStats {
  meta: { generatedAt: string; periodFrom: string; periodTo: string; comparisonPeriodFrom: string | null; comparisonPeriodTo: string | null }
  salonMasterId: string
  displayName: string
  totalBookings: number
  completedBookings: number
  completionRate: number | null
  gmvKopecks: number
  uniqueClients: number
  avgRating: number | null
  reviewCount: number
  bookingTimeline: Array<{ date: string; value: number }>
  revenueTimeline: Array<{ date: string; value: number }>
}

// ─── Team Chat ──────────────────────────────────────────────────────────────

export interface TeamChatMessage {
  id: string
  senderName: string
  senderRole: string
  message: string
  bookingRefId: string | null
  bookingRefLabel: string | null
  isQuickAction: boolean
  isMine: boolean
  createdAt: string
}

// ─── Salon Analytics ────────────────────────────────────────────────────────

export interface SalonClientMix {
  meta: { generatedAt: string; periodFrom: string; periodTo: string }
  newClients: number
  returningClients: number
  loyalClients: number
  lapsedClients: number
  totalClients: number
  repeatRate: number | null
}

export interface SalonOccupancy {
  meta: { generatedAt: string; periodFrom: string; periodTo: string }
  salonOccupancyPercent: number | null
  masters: Array<{
    salonMasterId: string
    displayName: string
    availableMinutes: number
    bookedMinutes: number
    occupancyPercent: number | null
    workloadState: 'UNDERUTILIZED' | 'BALANCED' | 'HIGH_LOAD'
  }>
}

// ─── Salon Booking ──────────────────────────────────────────────────────────

export interface SalonCatalogService {
  id: string
  key: string
  name: string
  minPriceKopecks: number
  maxPriceKopecks: number
  minDurationMinutes: number
  maxDurationMinutes: number
  masterCount: number
}

export interface SalonServiceOffering {
  salonMasterId: string
  salonMasterName: string
  salonMasterAvatarUrl: string | null
  serviceId: string
  priceKopecks: number
  durationMinutes: number
  onVacation: boolean
}

export interface SalonAnySlot {
  startsAt: string
  endsAt: string
  salonMasterId: string
  salonMasterName: string
  priceKopecks: number
  durationMinutes: number
  reason?: string | null
}

// ─── Client Visits ──────────────────────────────────────────────────────────

export interface ClientVisit {
  bookingId: string
  startsAt: string
  endsAt: string
  serviceTitle: string
  priceRubles: number
  status: string
  masterNote: string | null
  salonMasterName: string | null
}

// ─── Client Self Stats ──────────────────────────────────────────────────────

export interface ClientSelfStats {
  totalBookings: number
  completedBookings: number
  totalSpentKopecks: number
  uniqueMasters: number
  reviewsWritten: number
  favoriteCount: number
  memberSinceDays: number
  topServiceName: string | null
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
  /**
   * Structured machine-readable extras attached to error responses by
   * `BusinessRuleException(details = ...)` on the backend. Today's primary
   * producer is `EmailVerificationGuard` (PR-6) which ships a CTA payload
   * with `EMAIL_REQUIRED_FOR_BOOKING`:
   *
   *   `{ action: "ADD_EMAIL", reason: "MISSING" | "SUPPRESSED",
   *      addEmailUrl, supportEmail, supportPhone? }`
   *
   * Frontend consumers should narrow on `errorCode` first, then read
   * `details.<key>` with a fallback. New error sources should use the same
   * key-discipline (kebab-free, action verbs) so a single component can
   * dispatch on `details.action`.
   */
  details?: Record<string, string>
}

// ─── Master finance module (Фазы 3/6/7) — generated aliases (folded after gen:schema) ──
export type ExpenseCategory = components['schemas']['ExpenseDto']['category']
export type MasterExpense = components['schemas']['ExpenseDto']
export type UpsertExpense = components['schemas']['UpsertExpenseDto']
export type MasterPnl = components['schemas']['ProfitLossDto']
export type JournalEntryType = components['schemas']['JournalEntryDto']['type']
export type FinanceJournalEntry = components['schemas']['JournalEntryDto']
export type FinanceJournal = components['schemas']['FinanceJournalDto']
export type WorkloadState = components['schemas']['MasterOccupancyDto']['workloadState']
export type MasterOccupancy = components['schemas']['MasterOccupancyDto']
export type MonthlyPnlPoint = components['schemas']['MonthlyPnlPointDto']

// ─── Salon payroll (Фаза 4) — generated aliases ──
export type PayrollSchemeType = components['schemas']['PayrollConfigDto']['schemeType']
export type PayrollConfig = components['schemas']['PayrollConfigDto']
export type StaffPayrollRow = components['schemas']['StaffPayrollRowDto']
export type UpsertPayrollConfig = components['schemas']['UpsertPayrollConfigDto']
export type PayrollStatement = components['schemas']['PayrollStatementDto']

// ─── Inventory movements ledger (Склад · Движения) — generated alias ──
export type StockMovementType = components['schemas']['StockMovementDto']['type']
export type InventoryMovement = components['schemas']['StockMovementDto']

// ─── Inventory receiving + suppliers (Склад · Приёмка/Поставщики) — generated aliases ──
export type ReceiveStock = components['schemas']['ReceiveStockDto']
export type Supplier = components['schemas']['SupplierDto']
export type UpsertSupplier = components['schemas']['UpsertSupplierDto']
