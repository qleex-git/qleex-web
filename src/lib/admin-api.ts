import { api } from './axios'
import type { ApiResponse, Booking, SupportTicket, TicketDetail, TicketReply } from '@/types/api'
import type {
  AdminPortfolioPhoto,
  AdminUser,
  AuditEvent,
  BookingAnalytics,
  FeaturedMasterDto,
  FunnelAnalytics,
  MasterAnalytics,
  ModerationStatus,
  OverviewAnalytics,
  RealtimeAnalytics,
  ServiceAnalytics,
  Stats,
  UserAnalytics,
} from '@/types/admin'

// --- Admin ---

export const adminApi = {
  stats: () => api.get<ApiResponse<Stats>>('/admin/stats'),

  listUsers: () => api.get<ApiResponse<AdminUser[]>>('/admin/users'),
  getUser: (id: string) => api.get<ApiResponse<AdminUser>>(`/admin/users/${id}`),
  changeRole: (id: string, role: string) =>
    api.patch<ApiResponse<AdminUser>>(`/admin/users/${id}/role`, { role }),
  changeStatus: (id: string, status: string) =>
    api.patch<ApiResponse<AdminUser>>(`/admin/users/${id}/status`, { status }),
  changePlatformFee: (id: string, platformFeePercent: number) =>
    api.patch<ApiResponse<AdminUser>>(`/admin/users/${id}/platform-fee`, { platformFeePercent }),

  toggleFeatured: (masterId: string, featured: boolean) =>
    api.patch<ApiResponse<FeaturedMasterDto>>(`/admin/masters/${masterId}/featured`, { featured }),

  listBookings: (page = 0) =>
    api.get<ApiResponse<Booking[]>>('/admin/bookings', { params: { page } }),

  listAudit: (page = 0) =>
    api.get<ApiResponse<AuditEvent[]>>('/admin/audit', { params: { page } }),

  listPortfolio: (page = 0, size = 50, status?: ModerationStatus) =>
    api.get<ApiResponse<AdminPortfolioPhoto[]>>('/admin/portfolio', {
      params: { page, size, ...(status ? { status } : {}) },
    }),

  moderatePhoto: (photoId: string, status: ModerationStatus) =>
    api.patch<ApiResponse<void>>(`/admin/portfolio/${photoId}/moderate`, null, {
      params: { status },
    }),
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

  services: (from: string, to: string) =>
    api.get<ApiResponse<ServiceAnalytics>>('/admin/analytics/services', { params: { from, to } }),

  realtime: () =>
    api.get<ApiResponse<RealtimeAnalytics>>('/admin/analytics/realtime'),
}

// --- Support ---

export const supportApi = {
  listBookings: (page = 0) =>
    api.get<ApiResponse<Booking[]>>('/support/bookings', { params: { page } }),

  searchUsers: (q?: string) =>
    api.get<ApiResponse<AdminUser[]>>('/support/users', { params: q ? { q } : {} }),

  listTickets: (params?: { page?: number; status?: string; type?: string; authorId?: string; bookingId?: string }) =>
    api.get<ApiResponse<SupportTicket[]>>('/support/tickets', { params }),

  getTicket: (id: string) =>
    api.get<ApiResponse<TicketDetail>>(`/support/tickets/${id}`),

  replyToTicket: (id: string, message: string, isInternal = false) =>
    api.post<ApiResponse<TicketReply>>(`/support/tickets/${id}/replies`, { message, isInternal }),

  changeTicketStatus: (id: string, status: string) =>
    api.patch<ApiResponse<SupportTicket>>(`/support/tickets/${id}/status`, { status }),
}
