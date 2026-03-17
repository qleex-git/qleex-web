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

export interface AdminPortfolioPhoto {
  id: string
  url: string
  thumbnailUrl: string | null
  moderationStatus: string
  masterDisplayName: string
  masterId: string
  createdAt: string
}

// ─── Payments / Payouts ───────────────────────────────────────────────────────

export type StuckPayment  = components['schemas']['StuckPaymentDto']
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
