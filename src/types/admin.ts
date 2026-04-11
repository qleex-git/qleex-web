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
export type AuditEvent          = components['schemas']['AuditEventDto']
export type FeaturedMasterDto   = components['schemas']['FeaturedMasterDto']

// ─── Portfolio moderation ───────────────────────────────────────────────────────

export type ModerationStatus = 'APPROVED' | 'REJECTED'
export type AdminPortfolioPhoto = components['schemas']['AdminPortfolioPhotoDto']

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
  bookingTimeline: TimelinePoint[]
  deltaBookings: number | null
  avgRating: number | null
  reviewCount: number
}

export interface RevenueDashboard {
  gmvKopecks: number
  platformFeesKopecks: number
  refundsKopecks: number
  netRevenueKopecks: number
  transactionCount: number
  avgTransactionKopecks: number
  deltaGmv: number | null
  revenueTimeline: { date: string; gmvKopecks: number }[]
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

// ─── Subscription Analytics ──────────────────────────────────────────────────────

export interface SubscriptionAnalytics {
  meta: AnalyticsResponseMeta
  planDistribution: Record<string, number>
  commissionRevenueKopecks: number
  avgRevenuePerPlanKopecks: Record<string, number>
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
  backfilledDataIncluded: boolean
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
