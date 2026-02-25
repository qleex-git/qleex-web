import { api } from './axios'
import type {
  AdminUser,
  ApiResponse,
  AuditEvent,
  Booking,
  BookingAnalytics,
  FunnelAnalytics,
  MasterAnalytics,
  MasterProfile,
  MasterProfileSummary,
  MasterSchedule,
  MasterService,
  OverviewAnalytics,
  PortfolioPhoto,
  RealtimeAnalytics,
  ServiceAnalytics,
  SlotDto,
  Stats,
  TokenResponse,
  User,
  UserAnalytics,
} from '@/types/api'

// ─── Auth ────────────────────────────────────────────────────────────────────

export const authApi = {
  requestOtp: (identifier: string) =>
    api.post<ApiResponse<null>>('/auth/otp/request', { identifier }),

  verifyOtp: (identifier: string, code: string) =>
    api.post<ApiResponse<TokenResponse>>('/auth/otp/verify', { identifier, code }),

  loginTelegram: (initData: string) =>
    api.post<ApiResponse<TokenResponse>>('/auth/telegram', { initData }),

  refresh: (refreshToken: string) =>
    api.post<ApiResponse<TokenResponse>>('/auth/refresh', { refreshToken }),

  whoami: () => api.get<ApiResponse<User>>('/app/me'),
}

// ─── Masters ─────────────────────────────────────────────────────────────────

export const mastersApi = {
  list: (city?: string) =>
    api.get<ApiResponse<MasterProfileSummary[]>>('/public/masters', {
      params: city ? { city } : {},
    }),

  getById: (id: string) =>
    api.get<ApiResponse<MasterProfile>>(`/public/masters/${id}`),

  getSlots: (id: string, date: string, serviceId: string) =>
    api.get<ApiResponse<SlotDto[]>>(`/public/masters/${id}/slots`, {
      params: { date, serviceId },
    }),

  getMyProfile: () => api.get<ApiResponse<MasterProfile>>('/app/masters/me'),

  createProfile: (data: { displayName: string; bio?: string; city: string; avatarUrl?: string }) =>
    api.post<ApiResponse<MasterProfile>>('/app/masters/me', data),

  updateProfile: (data: { displayName: string; bio?: string; city: string; avatarUrl?: string }) =>
    api.put<ApiResponse<MasterProfile>>('/app/masters/me', data),

  addService: (data: { title: string; price: number; durationMinutes: number }) =>
    api.post<ApiResponse<MasterService>>('/app/masters/me/services', data),

  updateService: (id: string, data: { title: string; price: number; durationMinutes: number }) =>
    api.put<ApiResponse<MasterService>>(`/app/masters/me/services/${id}`, data),

  deleteService: (id: string) =>
    api.delete<ApiResponse<null>>(`/app/masters/me/services/${id}`),

  replaceSchedule: (slots: Array<{ dayOfWeek: string; startTime: string; endTime: string }>) =>
    api.put<ApiResponse<MasterSchedule[]>>('/app/masters/me/schedule', { slots }),

  addPortfolioPhoto: (data: { url: string; sortOrder?: number }) =>
    api.post<ApiResponse<PortfolioPhoto>>('/app/masters/me/portfolio', data),

  deletePortfolioPhoto: (id: string) =>
    api.delete<ApiResponse<null>>(`/app/masters/me/portfolio/${id}`),
}

// ─── Bookings ─────────────────────────────────────────────────────────────────

export const bookingsApi = {
  create: (data: { masterId: string; serviceId: string; startsAt: string; note?: string }) =>
    api.post<ApiResponse<Booking>>('/app/bookings', data),

  list: () => api.get<ApiResponse<Booking[]>>('/app/bookings'),

  getById: (id: string) => api.get<ApiResponse<Booking>>(`/app/bookings/${id}`),

  cancel: (id: string, reason?: string) =>
    api.delete<ApiResponse<Booking>>(`/app/bookings/${id}`, { data: { reason } }),

  confirm: (id: string) =>
    api.post<ApiResponse<Booking>>(`/app/bookings/${id}/confirm`),

  masterCancel: (id: string, reason?: string) =>
    api.post<ApiResponse<Booking>>(`/app/bookings/${id}/cancel`, { reason }),

  complete: (id: string) =>
    api.post<ApiResponse<Booking>>(`/app/bookings/${id}/complete`),

  noShow: (id: string) =>
    api.post<ApiResponse<Booking>>(`/app/bookings/${id}/no-show`),
}

// ─── Admin ────────────────────────────────────────────────────────────────────

export const adminApi = {
  stats: () => api.get<ApiResponse<Stats>>('/admin/stats'),

  listUsers: () => api.get<ApiResponse<AdminUser[]>>('/admin/users'),
  getUser: (id: string) => api.get<ApiResponse<AdminUser>>(`/admin/users/${id}`),
  changeRole: (id: string, role: string) =>
    api.patch<ApiResponse<AdminUser>>(`/admin/users/${id}/role`, { role }),
  changeStatus: (id: string, status: string) =>
    api.patch<ApiResponse<AdminUser>>(`/admin/users/${id}/status`, { status }),

  listBookings: (page = 0) =>
    api.get<ApiResponse<Booking[]>>('/admin/bookings', { params: { page } }),

  listAudit: (page = 0) =>
    api.get<ApiResponse<AuditEvent[]>>('/admin/audit', { params: { page } }),
}

// ─── Analytics ────────────────────────────────────────────────────────────────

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

// ─── Support ──────────────────────────────────────────────────────────────────

export const supportApi = {
  listBookings: (page = 0) =>
    api.get<ApiResponse<Booking[]>>('/support/bookings', { params: { page } }),

  searchUsers: (q?: string) =>
    api.get<ApiResponse<AdminUser[]>>('/support/users', { params: q ? { q } : {} }),
}
