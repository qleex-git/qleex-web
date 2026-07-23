/**
 * Bridge types — friendly aliases over auto-generated schema.
 *
 * Source: src/openapi.json  (committed, from Spring Boot springdoc-openapi)
 * Generated: src/types/api-generated.ts  (committed, run `npm run gen:api`)
 *
 * To update after backend DTO changes:
 *   npm run gen:schema   # needs running backend
 *   npm run gen:api      # offline, reads openapi.json
 *   # if new types added — add aliases below
 *   git add src/openapi.json src/types/api-generated.ts src/types/api.ts
 *
 * Anything hand-written below must be one of three things, and say which:
 * a re-widening for the Springdoc nullable gotcha (use `Nullable`), a genuine
 * NARROWING the schema cannot express (bare `string` for a Kotlin enum), or a
 * field the backend has not published yet. A verbatim copy of a generated field
 * is none of those — delete it, it can only diverge.
 */

import type { components } from './api-generated'

/**
 * Re-widen generated fields the backend sends as an explicit `null` — Springdoc
 * types a nullable Kotlin field as merely *optional*, so the generated shape is
 * `T | undefined` and never carries the null.
 *
 * The obvious `Gen & { x?: T | null }` does NOT work: TS intersects the two
 * property types and `(T | undefined) & (T | null | undefined)` distributes down
 * to `T | undefined` — the `| null` is silently discarded the moment the field
 * goes native. Omit-then-re-add is the only shape that survives regeneration.
 */
type Nullable<T, K extends keyof T> = Omit<T, K> & { [P in K]?: T[P] | null }

// ─── Core entities ────────────────────────────────────────────────────────────

/**
 * `uiState` (V67 `users.ui_state` JSONB + PATCH /me/ui-state) is native in the
 * generated UserDto now — no intersection needed. Values stay `unknown`:
 * forward-compatible, the backend can add keys without an FE regen and
 * useUiState's Zod schema is `.passthrough()`.
 */
export type User = components['schemas']['UserDto']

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
// V83 «шаг записи» (`slotStepMinutes` / `slotType`) is native here now. Both stay
// optional and preserve-on-omit server-side: omitting one leaves the stored value
// alone, like bufferMinutes / minAdvanceMinutes. The 5/10/15/20/30/60 whitelist is
// a runtime 400, not expressible in the schema — see SLOT_STEP_VALUES.
export type UpsertMasterProfileDto = components['schemas']['UpsertMasterProfileDto']
/** Phase 5 privacy-gated geo fields — null when the booking is PENDING/CANCELLED/NO_SHOW. */
export type BookingMaster        = Nullable<
  components['schemas']['BookingMasterDto'],
  'address' | 'latitude' | 'longitude' | 'shortAddress' | 'landmark' | 'accessNotes'
> & {
  // Narrowing: Springdoc emits bare `string` for this Kotlin enum.
  precisionLevel?: 'EXACT' | 'GENERALIZED' | 'AREA' | 'NONE'
}
// unreadChatCount, chatAvailable, chatWritable, overdue and `source` are all native
// in the generated BookingDto now. Nullable Kotlin fields Springdoc renders as merely
// optional still need the `| null` re-applied — hence `Nullable`, not an intersection.
export type Booking              = Omit<
  Nullable<
    components['schemas']['BookingDto'],
    'chatWritableUntil' | 'salonMasterId' | 'salonMasterName' | 'arrivedAt' | 'elapsedMinutes'
  >,
  'master'
> & {
  master: BookingMaster
  /**
   * Salon rooms/resources. The backend `BookingDto` gained these two fields, but
   * `openapi.json` has not been regenerated yet (needs a live backend) — so they
   * are hand-added here, same precedent as the `slotStepMinutes` / `slotType`
   * widening above. Delete this block and let them go native on the next
   * `npm run gen:schema` + `gen:api`. Optional-nullable to mirror the sibling
   * `salonMasterId` / `salonMasterName` shape (Springdoc renders nullable Kotlin
   * fields as merely optional), so existing `Booking` fixtures stay valid.
   */
  salonResourceId?: string | null
  salonResourceName?: string | null
}
export type SlotDto              = components['schemas']['SlotDto']
export type Review               = components['schemas']['ReviewDto']
export type Salon                = Nullable<
  components['schemas']['SalonDto'],
  | 'description'
  | 'address'
  | 'shortAddress'
  | 'city'
  | 'latitude'
  | 'longitude'
  | 'geoSource'
  | 'geoUpdatedAt'
  | 'landmark'
  | 'confidence'
  | 'accessNotes'
> & {
  // Still absent from the generated SalonDto (soft-delete lifecycle + admin flag).
  deletionRequestedAt?: string | null
  deletionFinalizedAt?: string | null
  isActive?: boolean
  // Narrowings — Springdoc emits bare `string` for both Kotlin enums.
  precisionLevel?: 'EXACT' | 'GENERALIZED' | 'AREA' | 'NONE'
  geoSource?: 'MANUAL' | 'BROWSER' | 'GEOCODER' | 'IMPORT' | null
}

/** Карточка салона в публичном каталоге (GET /public/salons). */
export type SalonListing = components['schemas']['SalonListingDto']

// ─── Master profile ───────────────────────────────────────────────────────────

// nextSlotAt, timezone, distanceKm, chatResponseMinutes, latitude, longitude,
// shortAddress and portfolioPreview are all native in the generated DTO now.
export type MasterProfileSummary = Nullable<
  components['schemas']['MasterProfileSummaryDto'],
  // Tiered search (category+q): 1 service-name match, 2 same-city category, 3 other city.
  'landmark' | 'matchTier'
> & {
  // Narrowing — Springdoc emits bare `string` for this Kotlin enum.
  precisionLevel?: 'EXACT' | 'GENERALIZED' | 'AREA' | 'NONE'
  // Still absent from the generated summary DTO (present on MasterProfileDto only).
  confidence?: number | null
}
/** Paginated slot-accurate availability catalog (GET /public/masters/availability). */
export type MasterCatalogPage = components['schemas']['MasterCatalogPage'] & {
  items: MasterProfileSummary[]
}
/**
 * Owner-view fields the backend *nulls out* on the public / generalised path
 * (`maxBookingsPerDay`, `slotStepMinutes`, `slotType`, moderation reasons, geo
 * precision extras). Springdoc renders them as plain optionals, so the `| null`
 * has to be re-applied through `Nullable` — see the helper's note on why an
 * intersection would drop it.
 */
export type MasterProfile        = Nullable<
  components['schemas']['MasterProfileDto'],
  | 'accessNotes'
  | 'landmark'
  | 'confidence'
  | 'moderationReasonCategory'
  | 'moderationReasonNote'
  | 'taxStatusDeclaredAt'
  | 'maxBookingsPerDay'
  | 'slotStepMinutes'
  | 'slotType'
> & {
  // NB: the own-profile self-pause flag is `active` (from MasterProfileDto, @JsonProperty("active")),
  // NOT `isActive` — that key only exists on AdminMasterProfileDto. Don't re-add an `isActive?` here.
  // Still absent from the generated schema (soft-delete lifecycle, not on MasterProfileDto).
  deletionRequestedAt?: string | null
  deletionFinalizedAt?: string | null
  // ── Narrowings. Springdoc emits bare `string` for these Kotlin enums, so the
  //    literal unions below are STRICTER than the generated shape, not a copy of
  //    it. Keep them until the backend annotates the DTOs.
  profileType?: 'INDIVIDUAL' | 'SALON_OWNER'
  precisionLevel?: 'EXACT' | 'GENERALIZED' | 'AREA' | 'NONE'
  /** Address moderation grade (Phase 1 BE). Owner/admin view only; public view is always VERIFIED. */
  addressVerification?: 'VERIFIED' | 'NEEDS_VERIFICATION'
  /** Profile moderation. Populated ONLY on GET /app/masters/me; nulled on the public path. */
  moderationStatus?: 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'BLOCKED'
  /** V41 — tax status declaration. */
  taxStatus?: 'NOT_SET' | 'NPD' | 'IP' | 'OOO'
  /** Access notes are a free-form string map; generated schema only says `unknown` values. */
  accessNotes?: Record<string, string | null> | null
  /**
   * «Тип графика» + rotation params (Feature 4). Owner-view only — the backend
   * nulls them on the public / generalised path (clients consume the computed
   * slots, not the rule), same masking as `slotStepMinutes`. Hand-added here
   * because the backend just shipped them and `openapi.json` has not been
   * regenerated (needs a live backend for `gen:api`) — same precedent as
   * `slotStepMinutes` / `SalonResourceDto`. Times arrive as `HH:mm:ss`
   * (`LocalTime`), dates as `yyyy-MM-dd` (`LocalDate`). Drop this block once
   * they go native on the next `gen:schema` + `gen:api`.
   */
  scheduleType?: ScheduleType | null
  cycleWorkDays?: number | null
  cycleOffDays?: number | null
  cycleAnchorDate?: string | null
  cycleStartTime?: string | null
  cycleEndTime?: string | null
  scheduleEffectiveFrom?: string | null
  scheduleEffectiveTo?: string | null
}

/**
 * Slot-generation strategy. Wire-level literals; never rendered — see
 * `SlotStepSelector` for the master-facing wording. FIXED = even grid from the
 * window start (the step applies); PACKED = candidates anchored on the ends of
 * existing bookings + buffer (the step is NOT read).
 *
 * Sourced from SalonMasterDto, the one schema where the field is required and
 * therefore non-optional.
 */
export type SlotType = components['schemas']['SalonMasterDto']['slotType']

/**
 * Body of `PUT /app/masters/me/slot-step` and
 * `PUT /app/salons/me/salon-masters/{id}/slot-step`.
 *
 * `slotStepMinutes` is REQUIRED (5/10/15/20/30/60 — missing / null / off-list is
 * a 400, not a no-op); `slotType` is optional and preserve-on-omit. The two
 * generated DTOs are structurally identical — asserted below so a future backend
 * divergence surfaces as a compile error instead of a runtime 400.
 */
export type UpdateSlotStepRequest = components['schemas']['SetSlotStepDto']
/** Compile-time guard: `never` here means the two slot-step bodies have diverged. */
export type AssertSlotStepBodiesMatch = [
  components['schemas']['SetSalonMasterSlotStepDto'] extends UpdateSlotStepRequest ? true : never,
  UpdateSlotStepRequest extends components['schemas']['SetSalonMasterSlotStepDto'] ? true : never,
]

/**
 * «Тип графика» (Feature 4). `WEEKLY` = the classic per-day-of-week grid;
 * `CYCLIC` = an N-on / M-off rotation anchored on a first-working-day date.
 * Wire-level literals from the backend `ScheduleType` (Kotlin enum-as-TEXT).
 */
export type ScheduleType = 'WEEKLY' | 'CYCLIC'

/**
 * Body of `PUT /app/masters/me/schedule-config` (Feature 4) — the targeted
 * «тип графика» update, NOT the full-replace weekly PUT (same rationale as
 * slot-step: the full PUT once wiped address/geo/socials).
 *
 * When `scheduleType='CYCLIC'` the backend REQUIRES `cycleWorkDays` (≥1),
 * `cycleOffDays` (≥0), `cycleAnchorDate`, `cycleStartTime`, `cycleEndTime` and
 * enforces start < end (400 otherwise). `WEEKLY` clears the rotation. Times are
 * `HH:mm` (the shape the weekly grid / recurring breaks already send); dates are
 * `yyyy-MM-dd`. Hand-added — not yet in `openapi.json` (needs a live backend for
 * `gen:api`), same precedent as `UpdateSlotStepRequest` / `SalonResourceDto`.
 */
export interface SetScheduleConfigDto {
  scheduleType: ScheduleType
  cycleWorkDays?: number | null
  cycleOffDays?: number | null
  cycleAnchorDate?: string | null
  cycleStartTime?: string | null
  cycleEndTime?: string | null
  scheduleEffectiveFrom?: string | null
  scheduleEffectiveTo?: string | null
}
export type MasterService        = components['schemas']['MasterServiceDto']
export type MasterSchedule       = components['schemas']['MasterScheduleDto']
export type PortfolioPhoto       = components['schemas']['PortfolioPhotoDto']
export type ServiceVariant       = components['schemas']['ServiceVariantDto']

/**
 * Kind of trust document («Документы») a master publishes on the public profile.
 * Wire-level literals from the backend `MasterCredentialKind` (Kotlin enum-as-TEXT).
 * NARROWING: the backend has not published the credential DTOs to `openapi.json`
 * yet (needs a live backend for `gen:api`), so this — and `MasterCredentialDto`
 * below — are hand-added, same precedent as `SlotType` / `SalonResourceDto`.
 * Replace with the generated schema on the next `gen:api`.
 */
export type MasterCredentialKind = 'DIPLOMA' | 'CERTIFICATE' | 'LICENSE' | 'AWARD' | 'OTHER'

/**
 * A master's trust document (diploma / certificate / license / award) shown on
 * the public profile. Mirrors `MasterCredentialDto` (backend). Content safety is
 * enforced synchronously at upload (magic-bytes) — there is NO async processing, so
 * `moderationStatus` is effectively always `APPROVED`. The REJECTED-handling in the
 * UI is defensive only (reserved for a future human-review queue; public reads hide it).
 */
export interface MasterCredentialDto {
  id: string
  title: string
  url: string
  kind: MasterCredentialKind
  issuer: string | null
  issuedYear: number | null
  sortOrder: number
  moderationStatus: 'PENDING' | 'APPROVED' | 'REJECTED'
}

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

export type ClientNote           = Nullable<
  components['schemas']['ClientNoteDto'],
  'formula' | 'formulaUpdatedAt'
>
export type CrmTag               = components['schemas']['TagDto']
// smartLabels / hasFormula are native (and required) in the generated DTO now.
// `lastServiceId` = most-recent COMPLETED service id, preselected by «Записать».
export type MasterClient         = Nullable<
  components['schemas']['MasterClientDto'],
  'lastSalonMasterName' | 'lastServiceId'
>

/**
 * A client this master has put on the «чёрный список» — blocked from ONLINE
 * self-booking only. Blocking never stops the master adding them as a walk-in
 * (the master's own action); only the client's own online booking is refused
 * server-side. Mirrors `BlockedClientDto` (backend). NARROWING: the backend has
 * not published this DTO to `openapi.json` yet (needs a live backend for
 * `gen:api`), so it is hand-added, same precedent as `SalonResourceDto` /
 * `MasterCredentialDto`. Replace with the generated schema on the next
 * `gen:api`. `blockedAt` is an ISO-8601 instant string.
 */
export interface BlockedClientDto {
  clientId: string
  reason: string | null
  blockedAt: string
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

// ─── Salon Resources (rooms / equipment) ────────────────────────────────────

/**
 * Kind of a bookable salon resource. Wire-level literals from the backend
 * `SalonResourceDto` (Kotlin enum-as-TEXT). NARROWING: the backend has not
 * published `SalonResourceDto` to `openapi.json` yet, so this — and the DTO
 * below — are hand-added (same precedent as `SlotType`). Replace with the
 * generated schema on the next `gen:api`.
 */
export type SalonResourceKind = 'ROOM' | 'EQUIPMENT'

/**
 * A bookable salon resource (a room or a piece of equipment). Owned by the
 * salon; clients never pick one — assignment is a salon-owner action. `active`
 * is false once soft-deleted; `sortOrder` drives column order in the calendar's
 * «Ресурсы» view.
 */
export interface SalonResourceDto {
  id: string
  name: string
  kind: SalonResourceKind
  sortOrder: number
  active: boolean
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
