import { api } from './axios'
import type {
  AdminUser,
  ApiResponse,
  AuditEvent,
  Booking,
  MasterProfile,
  MasterProfileSummary,
  SlotDto,
  Stats,
  TokenResponse,
  User,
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

  whoami: () => api.get<ApiResponse<User>>('/app/users/me'),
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

  createProfile: (data: unknown) =>
    api.post<ApiResponse<MasterProfile>>('/app/masters/me', data),

  updateProfile: (data: unknown) =>
    api.put<ApiResponse<MasterProfile>>('/app/masters/me', data),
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

// ─── Support ──────────────────────────────────────────────────────────────────

export const supportApi = {
  listBookings: (page = 0) =>
    api.get<ApiResponse<Booking[]>>('/support/bookings', { params: { page } }),

  searchUsers: (q?: string) =>
    api.get<ApiResponse<AdminUser[]>>('/support/users', { params: q ? { q } : {} }),
}
