import { api } from './axios'
import type { ApiResponse, Booking, MasterServiceBreakdown, MasterPeakTimes, MasterOps, SupportTicket, TicketDetail, TicketReply } from '@/types/api'
import type {
  AdminMasterAddress,
  AdminMasterModerationDto,
  AddressVerificationStatus,
  AdminPortfolioPhoto,
  AdminUser,
  AdminUserDetail,
  PendingCounts,
  AuditPage,
  AdminChatMessage,
  ModerationQueue,
  AbuseReport,
  AbuseReportPage,
  UserRestriction,
  CohortRetention,
  TrustSafety,
  BookingSourceBreakdown,
  BookingAnalytics,
  ClientInsights,
  FeaturedMasterDto,
  FunnelAnalytics,
  GeographicAnalytics,
  MasterAnalytics,
  ModerationStatus,
  ModerationStatusFilter,
  VerifyAddressBody,
  NotificationAnalytics,
  OnboardingFunnel,
  OperationalHealth,
  OverviewAnalytics,
  PagePayout,
  PayoutDto,
  PayoutSettingsDto,
  PayoutStats,
  PerMasterAnalytics,
  PerClientAnalytics,
  RealtimeAnalytics,
  RevenueDashboard,
  SearchAnalytics,
  ServiceAnalytics,
  Stats,
  StuckPayment,
  SupportAnalytics,
  UserAnalytics,
} from '@/types/admin'
import { toast } from 'sonner'

// --- Error handling for staff actions ---

export function handleStaffError(err: unknown) {
  const status = (err as { response?: { status?: number; data?: { error?: string } } })?.response?.status
  const message = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
  if (status === 400) toast.error(message || 'Укажите осмысленную причину')
  else if (status === 403) toast.error('Недостаточно прав')
  else if (status === 409) toast.error(message || 'Конфликт')
  else toast.error('Ошибка')
}

// --- Admin ---

// The /admin/users and /admin/staff list endpoints return a bare array with no
// page metadata (unlike /admin/payouts which returns totalPages), so the UI has
// to infer "a next page exists" from a full page: length >= ADMIN_PAGE_SIZE.
// Hoisted here so the requested page size and the Next-page gate can never drift
// apart. LIMITATION: this is still a heuristic — if the backend page size ever
// diverges from this value the gate is wrong. The real fix is a paged envelope
// (content + totalPages/totalElements) like payouts/abuse-reports.
export const ADMIN_PAGE_SIZE = 50

export const adminApi = {
  stats: () => api.get<ApiResponse<Stats>>('/admin/stats'),

  moderationQueue: () => api.get<ApiResponse<ModerationQueue>>('/admin/moderation/queue'),

  listAbuseReports: (params: { status?: string; page?: number; size?: number } = {}) =>
    api.get<ApiResponse<AbuseReportPage>>('/admin/abuse-reports', { params }),
  actionAbuseReport: (id: string, status: string) =>
    api.post<ApiResponse<AbuseReport>>(`/admin/abuse-reports/${id}/action`, { status }),
  userRestrictions: (userId: string) =>
    api.get<ApiResponse<UserRestriction[]>>(`/admin/users/${userId}/restrictions`),

  listUsers: (page = 0, role?: string, needsAttention?: boolean, size = ADMIN_PAGE_SIZE) =>
    api.get<ApiResponse<AdminUserDetail[]>>('/admin/users', {
      params: { page, size, ...(role ? { role } : {}), ...(needsAttention ? { needsAttention: true } : {}) },
    }),
  getUser: (id: string) => api.get<ApiResponse<AdminUserDetail>>(`/admin/users/${id}`),
  pendingCounts: () => api.get<ApiResponse<PendingCounts>>('/admin/pending-counts'),
  requestVerification: (id: string, channel: 'EMAIL' | 'PHONE') =>
    api.post<ApiResponse<void>>(`/admin/users/${id}/request-verification`, { channel }),
  deleteUserAvatar: (id: string, reason: string) =>
    api.delete<ApiResponse<void>>(`/admin/users/${id}/avatar`, { data: { reason } }),
  changeRole: (id: string, role: string, reason: string) =>
    api.patch<ApiResponse<AdminUser>>(`/admin/users/${id}/role`, { role, reason }),
  changeStatus: (id: string, status: string, reason: string) =>
    api.patch<ApiResponse<AdminUser>>(`/admin/users/${id}/status`, { status, reason }),
  changePlatformFee: (id: string, platformFeePercent: number, reason: string) =>
    api.patch<ApiResponse<AdminUser>>(`/admin/users/${id}/platform-fee`, { platformFeePercent, reason }),

  // null deadline = clear promo (Founding lifetime when paired with platform_fee_percent=0).
  // Non-null = ISO-8601 timestamp for the new promo end.
  changeFeePromotion: (id: string, feePromotionEndsAt: string | null, reason: string) =>
    api.patch<ApiResponse<AdminUser>>(`/admin/users/${id}/fee-promotion`, { feePromotionEndsAt, reason }),

  toggleFeatured: (masterId: string, featured: boolean) =>
    api.patch<ApiResponse<FeaturedMasterDto>>(`/admin/masters/${masterId}/featured`, { featured }),

  listBookings: (page = 0) =>
    api.get<ApiResponse<Booking[]>>('/admin/bookings', { params: { page } }),

  bookingsByMaster: (masterId: string, page = 0, size = 20) =>
    api.get<ApiResponse<Booking[]>>('/admin/bookings', { params: { masterId, page, size } }),

  bookingChat: (bookingId: string) =>
    api.get<ApiResponse<AdminChatMessage[]>>(`/admin/bookings/${bookingId}/chat`),

  listAudit: (params: { page?: number; size?: number; action?: string; actorId?: string; entityType?: string; entityId?: string; from?: string; to?: string; q?: string; refKey?: string; refId?: string } = {}) =>
    api.get<ApiResponse<AuditPage>>('/admin/audit', { params }),

  // Distinct action values present in the log — drives the audit action picker
  // so it never drifts from what the backend actually emits.
  listAuditActions: () =>
    api.get<ApiResponse<string[]>>('/admin/audit/actions'),

  exportAuditCsv: (params: { action?: string; actorId?: string; entityType?: string; entityId?: string; from?: string; to?: string; q?: string } = {}) =>
    api.get('/admin/audit/export', { params, responseType: 'blob' }),

  listPortfolio: (page = 0, size = 50, status?: ModerationStatusFilter) =>
    api.get<ApiResponse<AdminPortfolioPhoto[]>>('/admin/portfolio', {
      params: { page, size, ...(status ? { status } : {}) },
    }),

  moderatePhoto: (photoId: string, status: ModerationStatus, reason: string) =>
    api.patch<ApiResponse<void>>(`/admin/portfolio/${photoId}/moderate`, { status, reason }),

  // In-profile gallery: all photos for one master (any status) + hard delete + avatar delete.
  getMasterPortfolio: (masterId: string) =>
    api.get<ApiResponse<AdminPortfolioPhoto[]>>(`/admin/masters/${masterId}/portfolio`),
  deletePortfolioPhoto: (masterId: string, photoId: string, reason: string) =>
    api.delete<ApiResponse<void>>(`/admin/masters/${masterId}/portfolio/${photoId}`, { data: { reason } }),
  deleteMasterAvatar: (masterId: string, reason: string) =>
    api.delete<ApiResponse<void>>(`/admin/masters/${masterId}/avatar`, { data: { reason } }),

  // Master address-verification queue.
  listMasterAddresses: (page = 0, size = 50, status: AddressVerificationStatus = 'NEEDS_VERIFICATION') =>
    api.get<ApiResponse<AdminMasterAddress[]>>('/admin/masters/addresses', {
      params: { status, page, size },
    }),

  verifyMasterAddress: (masterId: string, body: VerifyAddressBody) =>
    api.patch<ApiResponse<void>>(`/admin/masters/${masterId}/address/verify`, body),

  // --- Master profile moderation (approval before public) ---
  listModerationQueue: (status = 'PENDING', page = 0, size = 50) =>
    api.get<ApiResponse<AdminMasterModerationDto[]>>('/admin/masters/moderation', {
      params: { status, page, size },
    }),
  approveMaster: (id: string) =>
    api.post<ApiResponse<AdminMasterModerationDto>>(`/admin/masters/${id}/approve`),
  rejectMaster: (id: string, body: { category: string; note: string }) =>
    api.post<ApiResponse<AdminMasterModerationDto>>(`/admin/masters/${id}/reject`, body),
  blockMaster: (id: string, body: { category: string; note: string }) =>
    api.post<ApiResponse<AdminMasterModerationDto>>(`/admin/masters/${id}/block`, body),
  // APPROVED → PAUSED. Temporarily hides the master from the catalogue (existing
  // bookings kept, new bookings blocked). Reversed by unpauseMaster. Same
  // {category, note} shape as reject/block (ModerateMasterDto).
  pauseMaster: (id: string, body: { category: string; note: string }) =>
    api.post<ApiResponse<AdminMasterModerationDto>>(`/admin/masters/${id}/pause`, body),
  // PAUSED → APPROVED. Republishes a paused master.
  unpauseMaster: (id: string) =>
    api.post<ApiResponse<AdminMasterModerationDto>>(`/admin/masters/${id}/unpause`),
  // BLOCKED → APPROVED. Reverses a block (the only non-terminal path out of BLOCKED). Reason ≥ 5
  // chars is required by the backend (AdminActionDto) and recorded in the audit chain.
  unblockMaster: (id: string, reason: string) =>
    api.post<ApiResponse<AdminMasterModerationDto>>(`/admin/masters/${id}/unblock`, { reason }),

  // Off-platform city requests — masters who chose "моего города нет в списке"
  // (city_id IS NULL). Read-only; surfaces demand to decide which city to launch next.
  listCityRequests: (page = 0, size = 100) =>
    api.get<ApiResponse<AdminMasterModerationDto[]>>('/admin/masters/city-requests', {
      params: { page, size },
    }),

  // Stuck payments
  listStuckPayments: (hours = 6) =>
    api.get<ApiResponse<StuckPayment[]>>('/admin/payments/stuck', { params: { hours } }),
  getProviderState: (id: string) =>
    api.get<ApiResponse<Record<string, unknown>>>(`/admin/payments/${id}/provider-state`),
  forceCapture: (id: string, reason: string) =>
    api.post<ApiResponse<string>>(`/admin/payments/${id}/force-capture`, { reason }),
  forceCancel: (id: string, reason: string) =>
    api.post<ApiResponse<string>>(`/admin/payments/${id}/force-cancel`, { reason }),

  // Payouts
  listPayouts: (params?: { status?: string; masterId?: string; from?: string; to?: string; page?: number; size?: number }) =>
    api.get<ApiResponse<PagePayout>>('/admin/payouts', { params }),
  getPayout: (id: string) =>
    api.get<ApiResponse<PayoutDto>>(`/admin/payouts/${id}`),
  payoutStats: () =>
    api.get<ApiResponse<PayoutStats>>('/admin/payouts/stats'),
  retryPayout: (id: string, reason: string) =>
    api.post<ApiResponse<PayoutDto>>(`/admin/payouts/${id}/retry`, { reason }),

  // Payout settings
  getPayoutSettings: (masterId: string) =>
    api.get<ApiResponse<PayoutSettingsDto | null>>(`/admin/payouts/masters/${masterId}/payout-settings`),
  verifyPayoutSettings: (masterId: string) =>
    api.post<ApiResponse<string>>(`/admin/payouts/masters/${masterId}/payout-settings/verify`),
  rejectPayoutSettings: (masterId: string, reason: string) =>
    api.post<ApiResponse<string>>(`/admin/payouts/masters/${masterId}/payout-settings/reject`, { reason }),

  // --- Staff management (SUPER_ADMIN→ADMIN, ADMIN→SUPPORT) ---
  listStaff: () => api.get<ApiResponse<StaffEntry[]>>('/admin/staff'),
  createStaff: (email: string, name: string, role: 'ADMIN' | 'SUPPORT') =>
    api.post<ApiResponse<StaffEntry>>('/admin/staff', { email, name, role }),
  reinviteStaff: (id: string) => api.post<ApiResponse<null>>(`/admin/staff/${id}/reinvite`),
  removeStaff: (id: string) => api.delete<ApiResponse<null>>(`/admin/staff/${id}`),
  // Change a staff member's email → re-invites to the new address (new temp pw + confirm link).
  changeStaffEmail: (id: string, email: string) =>
    api.patch<ApiResponse<null>>(`/admin/staff/${id}/email`, { email }),
  // Set a specific password for a staff member (SUPER_ADMIN only; PERM_SET_STAFF_PASSWORD).
  setStaffPassword: (id: string, password: string, reason: string) =>
    api.patch<ApiResponse<null>>(`/admin/users/${id}/password`, { password, reason }),

  // --- Phase 3a: dual-control role-grant approval (SUPER_ADMIN, two-operator) ---
  listPendingGrants: () => api.get<ApiResponse<StaffRoleGrant[]>>('/admin/role-grants/pending'),
  approveGrant: (id: string, reason: string) =>
    api.post<ApiResponse<null>>(`/admin/role-grants/${id}/approve`, { reason }),
  rejectGrant: (id: string, reason: string) =>
    api.post<ApiResponse<null>>(`/admin/role-grants/${id}/reject`, { reason }),

  // --- Phase 3b: time-bound roles + access review (SUPER_ADMIN) ---
  setRoleExpiry: (id: string, expiresAt: string | null, reason: string) =>
    api.patch<ApiResponse<null>>(`/admin/users/${id}/role-expiry`, { expiresAt, reason }),
  accessReview: () => api.get<ApiResponse<StaffAccessReviewRow[]>>('/admin/staff/access-review'),
  accessReviewCsv: () => api.get('/admin/staff/access-review.csv', { responseType: 'blob' }),

  // --- Phase 2b: admin session management (PERM_CHANGE_USER_STATUS + role-hierarchy guard) ---
  listUserSessions: (id: string) =>
    api.get<ApiResponse<AdminSessionDto[]>>(`/admin/users/${id}/sessions`),
  revokeUserSession: (id: string, rowId: string, reason: string) =>
    api.post<ApiResponse<null>>(`/admin/users/${id}/sessions/${rowId}/revoke`, { reason }),
  revokeAllUserSessions: (id: string, reason: string) =>
    api.post<ApiResponse<{ revokedCount: number }>>(`/admin/users/${id}/sessions/revoke-all`, { reason }),
}

/** A staff access-review row (backend StaffAccessReviewDto). */
export interface StaffAccessReviewRow {
  id: string
  name: string | null
  email: string | null
  role: string
  status: string
  grantedByEmail: string | null
  grantedAt: string | null
  lastLoginAt: string | null
  roleExpiresAt: string | null
  createdAt: string
}

/** A pending dual-control role-grant request (backend StaffRoleGrantDto). */
export interface StaffRoleGrant {
  id: string
  targetUserId: string
  targetEmail: string | null
  requestedRole: string
  requestedByEmail: string | null
  createdAt: string
  expiresAt: string
}

/** Backend SessionDto (admin view of a target's session). */
export interface AdminSessionDto {
  id: string
  sessionId: string
  userAgent: string | null
  ipPrefix: string | null
  lastUsedAt: string | null
  createdAt: string
  current: boolean
}

/** Staff console row (backend StaffManagementService.StaffEntry). */
export interface StaffEntry {
  id: string
  name: string | null
  email: string | null
  role: string
  status: string
  invitePending: boolean
}

// --- Analytics ---

export const analyticsApi = {
  overview: (from: string, to: string) =>
    api.get<ApiResponse<OverviewAnalytics>>('/admin/analytics/overview', { params: { from, to } }),

  users: (from: string, to: string) =>
    api.get<ApiResponse<UserAnalytics>>('/admin/analytics/users', { params: { from, to } }),

  bookings: (from: string, to: string) =>
    api.get<ApiResponse<BookingAnalytics>>('/admin/analytics/bookings', { params: { from, to } }),

  masters: (from: string, to: string) =>
    api.get<ApiResponse<MasterAnalytics>>('/admin/analytics/masters', { params: { from, to } }),

  funnel: (from: string, to: string) =>
    api.get<ApiResponse<FunnelAnalytics>>('/admin/analytics/funnel', { params: { from, to } }),

  cohorts: (from: string, to: string) =>
    api.get<ApiResponse<CohortRetention>>('/admin/analytics/cohorts', { params: { from, to } }),

  trustSafety: () =>
    api.get<ApiResponse<TrustSafety>>('/admin/analytics/trust-safety'),

  bookingFunnel: (from: string, to: string) =>
    api.get<ApiResponse<FunnelAnalytics>>('/admin/analytics/booking-funnel', { params: { from, to } }),

  bookingsBySource: (from: string, to: string) =>
    api.get<ApiResponse<BookingSourceBreakdown>>('/admin/analytics/bookings-by-source', { params: { from, to } }),

  services: (from: string, to: string) =>
    api.get<ApiResponse<ServiceAnalytics>>('/admin/analytics/services', { params: { from, to } }),

  realtime: () =>
    api.get<ApiResponse<RealtimeAnalytics>>('/admin/analytics/realtime'),

  masterDetail: (id: string, from: string, to: string) =>
    api.get<ApiResponse<PerMasterAnalytics>>(`/admin/analytics/masters/${id}`, { params: { from, to } }),

  clientDetail: (id: string, from: string, to: string) =>
    api.get<ApiResponse<PerClientAnalytics>>(`/admin/analytics/clients/${id}`, { params: { from, to } }),

  masterServices: (id: string, from: string, to: string) =>
    api.get<ApiResponse<MasterServiceBreakdown>>(`/admin/analytics/masters/${id}/services`, { params: { from, to } }),

  masterPeakTimes: (id: string, from: string, to: string) =>
    api.get<ApiResponse<MasterPeakTimes>>(`/admin/analytics/masters/${id}/peak-times`, { params: { from, to } }),

  masterOps: (id: string, from: string, to: string) =>
    api.get<ApiResponse<MasterOps>>(`/admin/analytics/masters/${id}/ops`, { params: { from, to } }),

  revenue: (from: string, to: string) =>
    api.get<ApiResponse<RevenueDashboard>>('/admin/analytics/revenue', { params: { from, to } }),

  onboarding: (from: string, to: string) =>
    api.get<ApiResponse<OnboardingFunnel>>('/admin/analytics/onboarding', { params: { from, to } }),

  clients: (from: string, to: string) =>
    api.get<ApiResponse<ClientInsights>>('/admin/analytics/clients', { params: { from, to } }),

  notifications: (from: string, to: string) =>
    api.get<ApiResponse<NotificationAnalytics>>('/admin/analytics/notifications', { params: { from, to } }),

  health: () =>
    api.get<ApiResponse<OperationalHealth>>('/admin/analytics/health'),

  geographic: (from: string, to: string) =>
    api.get<ApiResponse<GeographicAnalytics>>('/admin/analytics/geographic', { params: { from, to } }),

  search: (from: string, to: string) =>
    api.get<ApiResponse<SearchAnalytics>>('/admin/analytics/search', { params: { from, to } }),
}

// --- Support ---

export const supportApi = {
  listPayouts: (params?: { masterId?: string; bookingId?: string; page?: number; size?: number }) =>
    api.get<ApiResponse<PagePayout>>('/support/payouts', { params }),

  listBookings: (page = 0) =>
    api.get<ApiResponse<Booking[]>>('/support/bookings', { params: { page } }),

  // Returns AdminUserDetail (the assembler embeds masterProfile + name), same as /admin/users.
  searchUsers: (q?: string) =>
    api.get<ApiResponse<AdminUserDetail[]>>('/support/users', { params: q ? { q } : {} }),

  listTickets: (params?: { page?: number; status?: string; type?: string; authorId?: string; bookingId?: string }) =>
    api.get<ApiResponse<SupportTicket[]>>('/support/tickets', { params }),

  getTicket: (id: string) =>
    api.get<ApiResponse<TicketDetail>>(`/support/tickets/${id}`),

  // `internal`, not `isInternal`: the API strips the `is` prefix from boolean fields, so the old key
  // was silently dropped and every "внутренняя заметка" was created as a reply the CLIENT can read.
  replyToTicket: (id: string, message: string, isInternal = false) =>
    api.post<ApiResponse<TicketReply>>(`/support/tickets/${id}/replies`, { message, internal: isInternal }),

  changeTicketStatus: (id: string, status: string) =>
    api.patch<ApiResponse<SupportTicket>>(`/support/tickets/${id}/status`, { status }),
}

// --- Support Analytics ---

export const supportAnalyticsApi = {
  getOverview: (from: string, to: string) =>
    api.get<ApiResponse<SupportAnalytics>>('/admin/analytics/support', { params: { from, to } }).then(r => r.data.data),
}
