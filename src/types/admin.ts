/**
 * Admin/Support/Analytics types.
 * Used only in admin panel and support pages.
 */

export interface AdminUser {
  id: string
  role: 'CLIENT' | 'MASTER' | 'ADMIN' | 'SUPPORT'
  status: 'ACTIVE' | 'SUSPENDED' | 'BANNED'
  telegramChatId?: number
  createdAt: string
  identifiers: Array<{ provider: string; value: string; verified: boolean }>
  platformFeePercent?: number
}

export interface Stats {
  totalUsers: number
  totalMasters: number
  totalBookings: number
  pendingBookings: number
}

export interface AuditEvent {
  id: string
  actorId?: string
  action: string
  entityType?: string
  entityId?: string
  metadata?: string
  ipAddress?: string
  createdAt: string
}

// --- Analytics ---

export interface OverviewAnalytics {
  totalUsers: number
  newUsersInPeriod: number
  activeUsersToday: number
  totalBookings: number
  bookingsInPeriod: number
  completionRate: number
  activeMasters: number
  avgConfirmMinutes: number | null
  deltaUsers: number | null
  deltaBookings: number | null
  deltaCompletionRate: number | null
  deltaMasters: number | null
  funnelSummary: FunnelAnalytics | null
}

export interface TimelinePoint {
  date: string
  value: number
}

export interface RetentionCohort {
  cohortWeek: string
  cohortSize: number
  retentionByWeek: number[]
}

export interface UserAnalytics {
  dau: number
  wau: number
  mau: number
  newUsersTimeline: TimelinePoint[]
  activeUsersTimeline: TimelinePoint[]
  usersByProvider: Record<string, number>
  usersByRole: Record<string, number>
  retentionCohorts: RetentionCohort[]
}

export interface BookingTimelinePoint {
  date: string
  created: number
  completed: number
  cancelled: number
}

export interface HourCount {
  hour: number
  count: number
}

export interface DayCount {
  day: string
  count: number
}

export interface BookingAnalytics {
  statusBreakdown: Record<string, number>
  timeline: BookingTimelinePoint[]
  avgLeadTimeMinutes: number | null
  avgConfirmTimeMinutes: number | null
  peakHours: HourCount[]
  peakDays: DayCount[]
  completionRate: number
  cancellationRate: number
  noShowRate: number
}

export interface MasterRanking {
  displayName: string
  city: string
  totalBookings: number
  completedBookings: number
  completionRate: number
  avgResponseMinutes: number | null
}

export interface MasterAnalytics {
  totalActive: number
  newInPeriod: number
  avgBookingsPerMaster: number
  topMasters: MasterRanking[]
}

export interface FunnelStep {
  name: string
  count: number
  conversionFromPrevious: number | null
  conversionFromFirst: number | null
}

export interface FunnelAnalytics {
  steps: FunnelStep[]
}

export interface ServiceRanking {
  name: string
  totalBookings: number
  completedBookings: number
  avgPrice: number
  avgDurationMinutes: number
}

export interface ServiceAnalytics {
  topServices: ServiceRanking[]
  avgPrice: number
  avgDurationMinutes: number
}

export interface EventCount {
  eventName: string
  count: number
}

export interface RealtimeAnalytics {
  activeUsersNow: number
  bookingsCreatedToday: number
  bookingsConfirmedToday: number
  bookingsCompletedToday: number
  pendingBookings: number
  eventsLast5Min: number
  topEventsLast5Min: EventCount[]
}
