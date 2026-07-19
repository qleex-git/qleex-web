/**
 * Admin/Support/Analytics types — bridge over auto-generated schema.
 *
 * Source: src/openapi.yaml  (committed, from Spring Boot springdoc-openapi)
 * Generated: src/types/api-generated.ts  (committed, run `npm run gen:api`)
 */

import type { components } from './api-generated'

// ─── Admin entities ────────────────────────────────────────────────────────────

export type AdminUser           = components['schemas']['AdminUserDto']
export type Stats               = components['schemas']['StatsDto']
/** A UUID reference resolved to a display name at read time — the raw id is always kept. */
export type ResolvedRef = {
  key: string
  /** CLIENT | SERVICE | MASTER | BOOKING */
  type: string
  label: string
  id: string
  name?: string | null
}
// AuditEventDto gained actorName / actorRole / userAgent, then title / resolvedRefs
// (read-time humanisation) on the backend. Hand-merged until the next gen:api.
export type AuditEvent          = components['schemas']['AuditEventDto'] & {
  actorName?: string | null
  actorRole?: string | null
  userAgent?: string | null
  title?: string | null
  resolvedRefs?: ResolvedRef[] | null
}
export type AuditPage           = components['schemas']['AuditPageDto']
export type AdminChatMessage    = components['schemas']['AdminBookingChatMessageDto']
export type ModerationQueue     = components['schemas']['ModerationQueueDto']
export type AbuseReport         = components['schemas']['AbuseReportDto']
export type AbuseReportPage     = components['schemas']['AbuseReportPageDto']
export type UserRestriction     = components['schemas']['UserRestrictionDto']
export type CohortRetention     = components['schemas']['CohortRetentionDto']
export type TrustSafety         = components['schemas']['TrustSafetyDto']
export type BookingSourceBreakdown = components['schemas']['BookingSourceBreakdownDto']
export type FeaturedMasterDto   = components['schemas']['FeaturedMasterDto']

// ─── Portfolio moderation ───────────────────────────────────────────────────────

// The two ACTION targets a moderator can set.
export type ModerationStatus = 'APPROVED' | 'REJECTED'
// A photo's DISPLAY status also includes PENDING (re-review queue from
// ImageProcessingHandler) — used for listing/filtering, never as an action target.
export type ModerationStatusFilter = ModerationStatus | 'PENDING'
export type AdminPortfolioPhoto = components['schemas']['AdminPortfolioPhotoDto']

// ─── Unified admin profile (BE additions, hand-written until next gen:api) ───────
// AdminUserDto gained `avatarUrl`, `masterProfile`, `needsAttention`; new
// AdminMasterProfileDto + PendingCountsDto. Mirror the BE shapes exactly.

export interface AdminMasterProfile {
  id: string
  displayName: string
  city: string
  bio: string | null
  avatarUrl: string | null
  slug: string | null
  isActive: boolean
  moderationStatus: MasterModerationStatus
  moderationReasonNote: string | null
  profileCompleteness: number
  address: string | null
  shortAddress: string | null
  latitude: number | null
  longitude: number | null
  geoSource: string | null
  precisionLevel: string
  addressVerification: AddressVerificationStatus
  landmark: string | null
  serviceRadiusKm: number | null
}

/** AdminUserDto + the fields added on the backend (regen pending). */
export type AdminUserDetail = AdminUser & {
  /** Account display name (User.name) — backend AdminUserDto gained this; regen pending. */
  name?: string | null
  avatarUrl?: string | null
  masterProfile?: AdminMasterProfile | null
  needsAttention?: boolean
}

export interface PendingCounts {
  moderationPending: number
  addressesNeedingVerification: number
  portfolioPending: number
}

// ─── Master address verification queue ──────────────────────────────────────────
// Hand-written until the next `npm run gen:api` regen subsumes them (the BE
// AdminMasterAddressDto / VerifyAddressDto are not yet in the OpenAPI snapshot).

export type AddressVerificationStatus = 'VERIFIED' | 'NEEDS_VERIFICATION'

export interface AdminMasterAddress {
  masterId: string
  masterDisplayName: string
  city: string | null
  address: string | null
  shortAddress: string | null
  latitude: number | null
  longitude: number | null
  geoSource: string | null
  precisionLevel: string
  addressVerification: AddressVerificationStatus
  landmark: string | null
  updatedAt: string
}

// ─── Master profile moderation queue ─────────────────────────────────────────
// Hand-written until the next `npm run gen:api` regen subsumes the BE
// AdminMasterModerationDto into the OpenAPI snapshot.

export type MasterModerationStatus = 'DRAFT' | 'PENDING' | 'APPROVED' | 'PAUSED' | 'REJECTED' | 'BLOCKED'

export interface AdminMasterModerationDto {
  id: string
  userId: string
  displayName: string
  city: string | null
  avatarUrl: string | null
  bio: string | null
  slug: string | null
  moderationStatus: MasterModerationStatus
  moderationReasonCategory: string | null
  moderationReasonNote: string | null
  submittedAt: string | null
  moderatedAt: string | null
  profileCompleteness: number
  createdAt: string
}

export type VerifyAddressAction = 'APPROVE' | 'REJECT' | 'SNAP'

export interface VerifyAddressBody {
  action: VerifyAddressAction
  reason: string
  latitude?: number
  longitude?: number
  address?: string
  shortAddress?: string
}

// ─── Payments / Payouts ───────────────────────────────────────────────────────

export interface StuckPayment {
  paymentId: string
  bookingId: string
  provider: string
  amountKopecks: number
  ageHours: number
  providerRawStatus?: string | null
  holdExpiresAt?: string | null
}
export type ProviderState = Record<string, unknown>
export type PayoutDto     = components['schemas']['PayoutDto']
export type PayoutStats   = components['schemas']['PayoutStatsDto']
export type PayoutSettingsDto = components['schemas']['PayoutSettingsDto']
export type PagePayout    = components['schemas']['PagePayoutDto']

// ─── Analytics ─────────────────────────────────────────────────────────────────

export type OverviewAnalytics  = components['schemas']['OverviewDto']
export type UserAnalytics      = components['schemas']['UserAnalyticsDto']
export type BookingAnalytics   = components['schemas']['BookingAnalyticsDto']
export type MasterAnalytics    = components['schemas']['MasterAnalyticsDto']
export type ServiceAnalytics   = components['schemas']['ServiceAnalyticsDto']
export type RealtimeAnalytics  = components['schemas']['RealtimeDto']
export type FunnelAnalytics    = components['schemas']['FunnelDto']

// ─── Analytics sub-types ───────────────────────────────────────────────────────

export type RetentionCohort      = components['schemas']['RetentionCohort']
export type TimelinePoint        = components['schemas']['TimelinePoint']
export type BookingTimelinePoint = components['schemas']['BookingTimelinePoint']
export type HourCount            = components['schemas']['HourCount']
export type DayCount             = components['schemas']['DayCount']
export type EventCount           = components['schemas']['EventCount']
export type FunnelStep           = components['schemas']['FunnelStep']
export type MasterRanking        = components['schemas']['MasterRankingDto']
export type ServiceRanking       = components['schemas']['ServiceRankingDto']

// ─── Analytics Batch 2-8 types ────────────────────────────────────────────────
// INTENTIONALLY MANUAL: These are UI-shaped analytics types from observability-v2.
// Backend springdoc does not expose them via OpenAPI (analytics query endpoints
// return raw maps/custom DTOs not annotated for codegen). Keep manual until
// backend analytics DTOs are added to OpenAPI spec.

export interface PerMasterAnalytics {
  masterId: string
  displayName: string
  city: string | null
  isActive: boolean
  phoneMasked: string | null
  emailMasked: string | null
  totalBookings: number
  pendingBookings: number
  confirmedBookings: number
  completedBookings: number
  cancelledByClient: number
  cancelledByMaster: number
  noShowBookings: number
  completionRate: number | null
  avgResponseMinutes: number | null
  uniqueClients: number
  gmvKopecks: number
  // Booking-derived ("по броням") — optional so a pre-deploy backend payload still type-checks.
  masterRevenueGrossKopecks?: number
  bookedPipelineKopecks?: number
  masterPaidOutKopecks?: number
  masterPendingPayoutKopecks?: number
  bookingTimeline: TimelinePoint[]
  deltaBookings: number | null
  avgRating: number | null
  reviewCount: number
}

export interface ClientTopMaster {
  masterId: string
  displayName: string
  completedBookings: number
}

export interface PerClientAnalytics {
  meta: AnalyticsResponseMeta
  userId: string
  name: string | null
  phoneMasked: string | null
  emailMasked: string | null
  role: string
  status: string
  // Lifetime (unbounded).
  memberSince: string
  lastLoginAt: string | null
  lastBookingAt: string | null
  lifetimeBookings: number
  lifetimeCompleted: number
  lifetimeSpentKopecks: number
  uniqueMasters: number
  // Period-scoped.
  totalBookings: number
  completedBookings: number
  cancelledByClient: number
  cancelledByMaster: number
  cancelledBySystem: number
  noShowBookings: number
  spentInPeriodKopecks: number
  deltaBookings: number | null
  bookingTimeline: TimelinePoint[]
  topMasters: ClientTopMaster[]
}

export interface RevenueDashboard {
  // Payment-settlement ("по платежам") — real 0 offline.
  gmvKopecks: number
  platformFeesKopecks: number
  refundsKopecks: number
  netRevenueKopecks: number
  transactionCount: number
  avgTransactionKopecks: number
  deltaGmv: number | null
  // Booking-derived realized revenue ("по броням") — optional for BE-before-FE deploy safety.
  masterRevenueGrossKopecks?: number
  discountsKopecks?: number
  giftCardsKopecks?: number
  netBookedKopecks?: number
  platformCommissionKopecks?: number
  masterNetKopecks?: number
  bookedPipelineKopecks?: number
  noShowLostGrossKopecks?: number
  noShowCount?: number
  // Payout settlement — only source of paid/unpaid.
  masterPaidOutKopecks?: number
  masterPendingPayoutKopecks?: number
  deltaMasterRevenueGross?: number | null
  revenueTimeline: { date: string; gmvKopecks: number; masterRevenueGrossKopecks?: number }[]
  paymentMethodBreakdown: { method: string; count: number; amountKopecks: number }[]
  topMastersByRevenue: MasterRevenue[]
}

export interface MasterRevenue {
  masterId: string
  displayName: string
  city: string
  gmvKopecks: number
  feesKopecks: number
  transactionsCount: number
  masterRevenueGrossKopecks?: number
}

export interface OnboardingFunnel {
  steps: { name: string; count: number; conversionFromPrevious: number | null; conversionFromFirst: number | null }[]
}

export interface ClientInsights {
  totalClients: number
  newClients: number
  deltaNewClients: number | null
  bookingClients: number
  repeatClientRate: number
  avgBookingsPerClient: number
  churnedClients: number | null
  churnRate: number | null
  registrationTimeline: TimelinePoint[]
  clientsBySource: Record<string, number>
}

export interface NotificationAnalytics {
  totalSent: number
  totalFailed: number
  totalPending: number
  deliveryRate: number
  byChannel: Record<string, { sent: number; failed: number; pending: number; deliveryRate: number }>
  byEventType: { eventType: string; total: number; sent: number; failed: number }[]
  failureBreakdown: Record<string, number>
  timeline: { date: string; sent: number; failed: number }[]
}

export interface OperationalHealth {
  status: string
  indicators: HealthIndicator[]
  outboxOldestMinutes: number | null
  generatedAt: string
}

export interface HealthIndicator {
  name: string
  value: number
  threshold: number
  severity: string
}

// ─── Geographic Analytics ────────────────────────────────────────────────────────

export interface GeographicAnalytics {
  meta: AnalyticsResponseMeta
  cities: Array<{ city: string; bookings: number; revenueKopecks: number; masters: number; growthPercent: number | null }>
}

// ─── Search Analytics ────────────────────────────────────────────────────────────

export interface SearchAnalytics {
  meta: AnalyticsResponseMeta
  topQueries: Array<{ query: string; count: number }>
  noResultQueries: Array<{ query: string; count: number }>
  totalSearches: number
  ready: boolean
  readinessDetail: { ready: boolean; requiredEventsPresent: boolean; maxMissingPropRate: number; searchCategoryCoverage: number } | null
}

// ─── Support Analytics ──────────────────────────────────────────────────────────

export interface AnalyticsResponseMeta {
  from: string
  to: string
  generatedAt: string
}

export interface SupportAnalytics {
  meta: AnalyticsResponseMeta
  totalTickets: number
  openTickets: number
  avgCsat: number | null
  csatCount: number
  avgFirstReplyMinutes: number | null
  medianFirstReplyMinutes: number | null
  p95FirstReplyMinutes: number | null
  avgResolutionMinutes: number | null
  medianResolutionMinutes: number | null
  byStatus: Record<string, number>
  byType: Record<string, number>
  byCategory: Record<string, number>
  bySeverity: Record<string, number>
  timeline: Array<{ date: string; value: number }>
  backlog: SupportBacklog
  agentWorkload: AgentWorkload[]
  isBackfilledDataIncluded: boolean
}

export interface SupportBacklog {
  under24h: number
  under48h: number
  under7d: number
  over7d: number
  unassigned: number
}

export interface AgentWorkload {
  agentId: string
  agentName: string
  assignedOpen: number
  resolvedInPeriod: number
  avgResolutionMinutes: number | null
}
