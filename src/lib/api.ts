import { api } from './axios'
import { getDeviceId } from './device-id'
import type { AccountContext } from './account-context'
import type {
  ApiResponse,
  Booking,
  BirthdayItem,
  ClientNote,
  ClientSort,
  ClientSegment,
  ClientPackage,
  ClientSelfStats,
  ClientVisit,
  CrmTag,
  Earnings,
  GiftCard,
  GiftCardCheckResult,
  RevenueByDay,
  InboxNotification,
  IntakeAnswer,
  IntakeForm,
  IntakeQuestion,
  IntakeResponse,
  MasterClient,
  MasterProfile,
  MasterProfileSummary,
  MasterSchedule,
  MasterService,
  MasterStats,
  PortfolioPhoto,
  PresignedUrlResponse,
  Review,
  Salon,
  ServicePackage,
  SlotDto,
  SlugCheck,
  SupportTicket,
  Subscription,
  TicketCategory,
  TicketDetail,
  TicketReply,
  TicketSeverity,
  TicketSource,
  TicketStatus,
  TicketType,
  TelegramLoginIntentResponse,
  TokenResponse,
  SavedPaymentMethod,
  BindCardResponse,
  BindingStatus,
  TrustedDevice,
  UnreadCount,
  User,
  PromoValidationResult,
  UserPromoCode,
  ScheduleException,
  CreateScheduleExceptionRequest,
  SetVacationRequest,
  SetVacationResult,
  DayAvailability,
  ChatMessage,
  ChatMessagesResponse,
  ChatThreadInfo,
  TimeBlock,
  VisitPhoto,
  ServiceVariant,
  AnyMasterSlot,
  MasterAnalyticsDashboard,
  MasterServiceBreakdown,
  MasterPeakTimes,
  SalonAnySlot,
  SalonCatalogService,
  SalonClientMix,
  SalonDashboardStats,
  TeamChatMessage,
  SalonServiceOffering,
  SalonMasterDetailStats,
  SalonOccupancy,
} from '@/types/api'

// ─── Helpers ─────────────────────────────────────────────────────────────────

function withRegContext(
  context?: AccountContext,
  config?: { headers?: Record<string, string> },
) {
  if (!context) return config
  return {
    ...config,
    headers: {
      ...(config?.headers ?? {}),
      'X-Registration-Context': context,
    },
  }
}

const turnstileHeaders = (token?: string | null): Record<string, string> =>
  token ? { 'X-Turnstile-Token': token } : {}

// ─── Auth ────────────────────────────────────────────────────────────────────

export const authApi = {
  requestPhoneOtp: (phone: string, turnstileToken?: string | null) =>
    api.post<ApiResponse<null>>('/auth/phone/request', { phone }, {
      headers: turnstileHeaders(turnstileToken),
    }),

  verifyPhoneOtp: (phone: string, code: string, context?: AccountContext) =>
    api.post<ApiResponse<TokenResponse>>('/auth/phone/verify',
      { phone, code, deviceId: getDeviceId() },
      withRegContext(context),
    ),

  requestEmailOtp: (email: string, turnstileToken?: string | null) =>
    api.post<ApiResponse<null>>('/auth/email/request', { email }, {
      headers: turnstileHeaders(turnstileToken),
    }),

  verifyEmailOtp: (email: string, code: string, context?: AccountContext) =>
    api.post<ApiResponse<TokenResponse>>('/auth/email/verify',
      { email, code, deviceId: getDeviceId() },
      withRegContext(context),
    ),

  telegramIntent: (context?: AccountContext) =>
    api.post<ApiResponse<TelegramLoginIntentResponse>>('/auth/telegram/intent', null,
      withRegContext(context),
    ),

  // ВАЖНО: telegramVerify БЕЗ context — backend V26 берёт из session.botContext
  telegramVerify: (sessionToken: string, code: string) =>
    api.post<ApiResponse<TokenResponse>>('/auth/telegram/verify', { sessionToken, code, deviceId: getDeviceId() }),

  loginTelegram: (initData: string, context?: AccountContext) =>
    api.post<ApiResponse<TokenResponse>>('/auth/telegram',
      { initData, deviceId: getDeviceId() },
      withRegContext(context),
    ),

  refresh: (refreshToken: string) =>
    api.post<ApiResponse<TokenResponse>>('/auth/refresh', { refreshToken, deviceId: getDeviceId() }),

  whoami: () => api.get<ApiResponse<User>>('/app/me'),

  updateMe: (data: { name: string; avatarUrl?: string | null }) =>
    api.put<ApiResponse<User>>('/app/me', data),

  deleteAccount: () => api.delete<ApiResponse<User>>('/app/me'),

  restoreAccount: () => api.post<ApiResponse<User>>('/app/me/restore'),

  exportMyData: () => api.post('/app/me/data-export', null, { responseType: 'blob' }),

  getMyStats: () => api.get<ApiResponse<ClientSelfStats>>('/app/me/stats').then(r => r.data.data),
}

/** Remove undefined/null/empty-string values for stable cache keys */
function cleanParams(obj: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== ''),
  )
}

// ─── Cities ──────────────────────────────────────────────────────────────────

export interface CityDto {
  id: string
  name: string
  slug: string
  timezone: string
  region?: string | null
  isPopular: boolean
  activeMasterCount: number
  availability: 'SUPPORTED_WITH_SUPPLY' | 'SUPPORTED_NO_SUPPLY'
}

export const citiesApi = {
  list: () => api.get<ApiResponse<CityDto[]>>('/public/cities'),
}

// ─── Masters ─────────────────────────────────────────────────────────────────

export const mastersApi = {
  list: (params: {
    city?: string; salonId?: string; q?: string; sort?: string;
    category?: string; priceMin?: number; priceMax?: number;
    minRating?: number; availableToday?: boolean;
    latitude?: number; longitude?: number; radiusKm?: number;
  } = {}) =>
    api.get<ApiResponse<MasterProfileSummary[]>>('/public/masters', {
      params: cleanParams({
        city: params.city,
        salonId: params.salonId,
        q: params.q,
        sort: params.sort && params.sort !== 'DEFAULT' ? params.sort : undefined,
        category: params.category,
        priceMin: params.priceMin,
        priceMax: params.priceMax,
        minRating: params.minRating,
        availableToday: params.availableToday || undefined,
        latitude: params.latitude,
        longitude: params.longitude,
        radiusKm: params.radiusKm,
      }),
    }),

  getById: (id: string) =>
    api.get<ApiResponse<MasterProfile>>(`/public/masters/${id}`),

  getSlots: (id: string, date: string, serviceId: string, variantId?: string) =>
    api.get<ApiResponse<SlotDto[]>>(`/public/masters/${id}/slots`, {
      params: cleanParams({ date, serviceId, variantId }),
    }),

  getNextSlot: (id: string, serviceId?: string) =>
    api.get<ApiResponse<SlotDto | null>>(`/public/masters/${id}/next-slot`, {
      params: cleanParams({ serviceId }),
    }),

  getMyProfile: () => api.get<ApiResponse<MasterProfile>>('/app/masters/me'),

  deactivateProfile: () => api.put<ApiResponse<MasterProfile>>('/app/masters/me/deactivate'),
  activateProfile: () => api.put<ApiResponse<MasterProfile>>('/app/masters/me/activate'),
  requestProfileDeletion: () => api.delete<ApiResponse<MasterProfile>>('/app/masters/me'),
  restoreProfile: () => api.post<ApiResponse<MasterProfile>>('/app/masters/me/restore'),

  getMyStats: () => api.get<ApiResponse<MasterStats>>('/app/masters/me/stats'),

  createProfile: (data: { displayName: string; bio?: string; city: string; cityId?: string; avatarUrl?: string; cancellationWindowHours?: number; timezone?: string; profileType?: string }) =>
    api.post<ApiResponse<MasterProfile>>('/app/masters/me', data),

  updateProfile: (data: { displayName: string; bio?: string; city: string; cityId?: string; avatarUrl?: string; cancellationWindowHours?: number; timezone?: string; bufferMinutes?: number; profileType?: string }) =>
    api.put<ApiResponse<MasterProfile>>('/app/masters/me', data),

  addService: (data: { title: string; price: number; durationMinutes: number; description?: string; autoConfirm?: boolean; aftercareText?: string }) =>
    api.post<ApiResponse<MasterService>>('/app/masters/me/services', data),

  updateService: (id: string, data: { title: string; price: number; durationMinutes: number; description?: string; autoConfirm?: boolean; aftercareText?: string }) =>
    api.put<ApiResponse<MasterService>>(`/app/masters/me/services/${id}`, data),

  deleteService: (id: string, force = false) =>
    api.delete<ApiResponse<null>>(`/app/masters/me/services/${id}`, { params: force ? { force: true } : {} }),

  reorderServices: (serviceIds: string[]) =>
    api.put<ApiResponse<MasterService[]>>(`/app/masters/me/services/reorder`, { serviceIds }),

  replaceSchedule: (slots: Array<{ dayOfWeek: string; startTime: string; endTime: string }>) =>
    api.put<ApiResponse<MasterSchedule[]>>('/app/masters/me/schedule', { slots }),

  addPortfolioPhoto: (data: { url: string; sortOrder?: number; storageKey?: string }) =>
    api.post<ApiResponse<PortfolioPhoto>>('/app/masters/me/portfolio', data),

  getPresignedUploadUrl: (contentType: string, fileSize: number) =>
    api.post<ApiResponse<PresignedUrlResponse>>('/app/upload/presigned-url', { contentType, fileSize }),

  deletePortfolioPhoto: (id: string) =>
    api.delete<ApiResponse<null>>(`/app/masters/me/portfolio/${id}`),

  getBySlug: (slug: string) =>
    api.get<ApiResponse<MasterProfile>>(`/public/masters/by-slug/${encodeURIComponent(slug)}`),

  updateSlug: (slug: string) =>
    api.put<ApiResponse<MasterProfile>>('/app/masters/me/slug', { slug }),

  checkSlug: (slug: string) =>
    api.get<ApiResponse<SlugCheck>>('/app/masters/me/slug/check', { params: { slug } }),

  getEarnings: (from: string, to: string) =>
    api.get<ApiResponse<Earnings>>('/app/masters/me/earnings', { params: { from, to } }),

  getEarningsDaily: (from: string, to: string) =>
    api.get<ApiResponse<RevenueByDay[]>>('/app/masters/me/earnings/daily', { params: { from, to } }),

  exportEarningsCsv: (from: string, to: string) =>
    api.get('/app/masters/me/earnings/export', { params: { from, to }, responseType: 'blob' }),

  getSubscription: () =>
    api.get<ApiResponse<Subscription | null>>('/app/masters/me/subscription'),

  subscribe: () =>
    api.post<ApiResponse<Subscription>>('/app/masters/me/subscription'),

  cancelSubscription: () =>
    api.delete<ApiResponse<Subscription>>('/app/masters/me/subscription'),

  // Schedule exceptions
  getScheduleExceptions: () =>
    api.get<ApiResponse<ScheduleException[]>>('/app/masters/me/schedule-exceptions'),

  addScheduleException: (data: CreateScheduleExceptionRequest) =>
    api.post<ApiResponse<ScheduleException>>('/app/masters/me/schedule-exceptions', data),

  deleteScheduleException: (id: string) =>
    api.delete<ApiResponse<null>>(`/app/masters/me/schedule-exceptions/${id}`),

  // Vacation
  setVacation: (data: SetVacationRequest) =>
    api.put<ApiResponse<SetVacationResult>>('/app/masters/me/vacation', data),

  // Public availability
  getPublicAvailability: (masterId: string, from: string, to: string) =>
    api.get<ApiResponse<DayAvailability[]>>(`/public/masters/${masterId}/availability`, {
      params: { from, to },
    }),

  // Time blocks
  createTimeBlock: (data: { startsAt: string; endsAt: string; reason?: string }) =>
    api.post<ApiResponse<TimeBlock>>('/app/masters/me/time-blocks', data),

  listTimeBlocks: (from: string, to: string) =>
    api.get<ApiResponse<TimeBlock[]>>('/app/masters/me/time-blocks', { params: { from, to } }),

  deleteTimeBlock: (id: string) =>
    api.delete('/app/masters/me/time-blocks/' + id),

  // Visit photos
  requestPhotoUpload: (clientId: string, data: { bookingId: string; type: 'BEFORE' | 'AFTER'; contentType: string }) =>
    api.post<ApiResponse<{ uploadUrl: string; photoId: string }>>(`/app/masters/me/clients/${clientId}/photos/upload-url`, data),

  confirmPhotoUpload: (clientId: string, photoId: string) =>
    api.post<ApiResponse<VisitPhoto>>(`/app/masters/me/clients/${clientId}/photos/${photoId}/confirm`),

  listVisitPhotos: (clientId: string, bookingId?: string) =>
    api.get<ApiResponse<VisitPhoto[]>>(`/app/masters/me/clients/${clientId}/photos`, { params: bookingId ? { bookingId } : {} }),

  deleteVisitPhoto: (clientId: string, photoId: string) =>
    api.delete(`/app/masters/me/clients/${clientId}/photos/${photoId}`),

  // Client export
  exportClients: () =>
    api.get<ArrayBuffer>('/app/masters/me/clients/export', { responseType: 'arraybuffer' }),

  // Service variants
  createVariant: (serviceId: string, data: { name: string; price: number; durationMinutes: number }) =>
    api.post<ApiResponse<ServiceVariant>>(`/app/masters/me/services/${serviceId}/variants`, data),

  updateVariant: (serviceId: string, variantId: string, data: { name: string; price: number; durationMinutes: number }) =>
    api.put<ApiResponse<ServiceVariant>>(`/app/masters/me/services/${serviceId}/variants/${variantId}`, data),

  deleteVariant: (serviceId: string, variantId: string) =>
    api.delete(`/app/masters/me/services/${serviceId}/variants/${variantId}`),

  // Any-master slots
  getAnyMasterSlots: (category: string, date: string, city?: string) =>
    api.get<ApiResponse<AnyMasterSlot[]>>('/public/slots/any-master', { params: cleanParams({ category, date, city }) }),

  // Portfolio (public + update)
  getPortfolio: (masterId: string, serviceId?: string) =>
    api.get<ApiResponse<PortfolioPhoto[]>>(`/public/masters/${masterId}/portfolio`, { params: serviceId ? { serviceId } : {} }),

  updatePortfolioPhoto: (photoId: string, serviceId?: string) =>
    api.put<ApiResponse<PortfolioPhoto>>(`/app/masters/me/portfolio/${photoId}`, { serviceId }),

  // Analytics
  getAnalyticsDashboard: (from: string, to: string) =>
    api.get<ApiResponse<MasterAnalyticsDashboard>>('/app/masters/me/analytics/dashboard', { params: { from, to } }).then(r => r.data.data),

  getAnalyticsServices: (from: string, to: string) =>
    api.get<ApiResponse<MasterServiceBreakdown>>('/app/masters/me/analytics/services', { params: { from, to } }).then(r => r.data.data),

  getAnalyticsPeakTimes: (from: string, to: string) =>
    api.get<ApiResponse<MasterPeakTimes>>('/app/masters/me/analytics/peak-times', { params: { from, to } }).then(r => r.data.data),
}

// ─── Bookings ─────────────────────────────────────────────────────────────────

export const bookingsApi = {
  create: (data: {
    masterId: string; serviceId: string; startsAt: string;
    savedPaymentMethodId?: string; savePaymentMethod?: boolean; deviceId?: string;
    paymentMode?: string; promoCode?: string; variantId?: string;
    giftCardCode?: string; clientPackageId?: string;
    salonMasterId?: string;
  }) =>
    api.post<ApiResponse<Booking>>('/app/bookings', data),

  list: (status?: string) =>
    api.get<ApiResponse<Booking[]>>('/app/bookings', { params: status ? { status } : undefined }),

  calendarList: (from: string, to: string) =>
    api.get<ApiResponse<Booking[]>>('/app/bookings', { params: { from, to } }),

  getById: (id: string) => api.get<ApiResponse<Booking>>(`/app/bookings/${id}`),

  cancel: (id: string, reason?: string) =>
    api.delete<ApiResponse<Booking>>(`/app/bookings/${id}`, { data: { reason } }),

  confirm: (id: string) =>
    api.post<ApiResponse<Booking>>(`/app/bookings/${id}/confirm`),

  masterCancel: (id: string, reason?: string) =>
    api.post<ApiResponse<Booking>>(`/app/bookings/${id}/cancel`, { reason }),

  arrive: (id: string) =>
    api.post<ApiResponse<Booking>>(`/app/bookings/${id}/arrive`),

  complete: (id: string) =>
    api.post<ApiResponse<Booking>>(`/app/bookings/${id}/complete`),

  noShow: (id: string) =>
    api.post<ApiResponse<Booking>>(`/app/bookings/${id}/no-show`),

  tip: (bookingId: string, data: { amountRubles: number; savedPaymentMethodId?: string; deviceId?: string }) =>
    api.post<ApiResponse<import('@/types/api').TipResult>>(`/app/bookings/${bookingId}/tip`, data),

  reschedule: (bookingId: string, data: { startsAt: string }) =>
    api.post<ApiResponse<import('@/types/api').RescheduleResult>>(`/app/bookings/${bookingId}/reschedule`, data),

  getCalendar: (bookingId: string) =>
    api.get<ArrayBuffer>(`/app/bookings/${bookingId}/calendar`, { responseType: 'arraybuffer' }),

  getRescheduleSuggestions: (bookingId: string) =>
    api.get<ApiResponse<SlotDto[]>>(`/app/bookings/${bookingId}/reschedule-suggestions`),
}

// ─── Reviews ─────────────────────────────────────────────────────────────────

export const reviewsApi = {
  create: (bookingId: string, data: { rating: number; text?: string; photoStorageKeys?: string[] }) =>
    api.post<ApiResponse<Review>>(`/app/bookings/${bookingId}/review`, data),

  getForMaster: (masterId: string) =>
    api.get<ApiResponse<Review[]>>(`/public/masters/${masterId}/reviews`),

  replyToReview: (reviewId: string, data: { text: string }) =>
    api.post<ApiResponse<Review>>(`/app/masters/me/reviews/${reviewId}/reply`, data),

  editReply: (reviewId: string, data: { text: string }) =>
    api.put<ApiResponse<Review>>(`/app/masters/me/reviews/${reviewId}/reply`, data),

  getMyReviews: (params?: { page?: number; size?: number }) =>
    api.get<ApiResponse<Review[]>>('/app/masters/me/reviews', { params }),

  getUploadUrl: (contentType: string) =>
    api.post<ApiResponse<{ uploadUrl: string; storageKey: string }>>('/app/reviews/upload-url', { contentType }),
}

// ─── Payouts ─────────────────────────────────────────────────────────────────

import type { PayoutDto, PayoutSettingsDto, PayoutSummaryDto, UpdatePayoutSettings, PagePayoutDto } from '@/types/api'

export const payoutsApi = {
  getPayouts: (page = 0, size = 20) =>
    api.get<ApiResponse<PagePayoutDto>>('/app/masters/me/payouts', { params: { page, size } }),

  getSummary: () =>
    api.get<ApiResponse<PayoutSummaryDto>>('/app/masters/me/payouts/summary'),

  getSettings: () =>
    api.get<ApiResponse<PayoutSettingsDto | null>>('/app/masters/me/payout-settings'),

  updateSettings: (data: UpdatePayoutSettings) =>
    api.put<ApiResponse<PayoutSettingsDto>>('/app/masters/me/payout-settings', data),

  validateSettings: (data: UpdatePayoutSettings) =>
    api.post<ApiResponse<string>>('/app/masters/me/payout-settings/validate', data),
}

// ─── Salons ──────────────────────────────────────────────────────────────────

export const salonsApi = {
  getById: (id: string) =>
    api.get<ApiResponse<Salon>>(`/public/salons/${id}`),

  getMySalon: () =>
    api.get<ApiResponse<Salon>>('/app/salons/me'),

  deactivateSalon: () => api.put<ApiResponse<Salon>>('/app/salons/me/deactivate'),
  activateSalon: () => api.put<ApiResponse<Salon>>('/app/salons/me/activate'),
  requestSalonDeletion: () => api.delete<ApiResponse<Salon>>('/app/salons/me'),
  restoreSalon: () => api.post<ApiResponse<Salon>>('/app/salons/me/restore'),

  create: (data: { name: string; logoUrl?: string; primaryColor?: string; description?: string }) =>
    api.post<ApiResponse<Salon>>('/app/salons', data),

  update: (data: { name?: string; logoUrl?: string; primaryColor?: string; description?: string }) =>
    api.put<ApiResponse<Salon>>('/app/salons/me', data),

  inviteMaster: (userId: string) =>
    api.post<ApiResponse<null>>(`/app/salons/me/masters/${userId}`),

  removeMaster: (userId: string) =>
    api.delete<ApiResponse<null>>(`/app/salons/me/masters/${userId}`),

  getStats: (from: string, to: string) =>
    api.get<ApiResponse<SalonDashboardStats>>('/app/salons/me/stats', { params: { from, to } }),

  getServiceBreakdown: (from: string, to: string) =>
    api.get<ApiResponse<MasterServiceBreakdown>>('/app/salons/me/analytics/services', { params: { from, to } }),

  getPeakTimes: (from: string, to: string) =>
    api.get<ApiResponse<MasterPeakTimes>>('/app/salons/me/analytics/peak-times', { params: { from, to } }),

  getClientMix: (from: string, to: string) =>
    api.get<ApiResponse<SalonClientMix>>('/app/salons/me/analytics/client-mix', { params: { from, to } }),

  getOccupancy: (from: string, to: string) =>
    api.get<ApiResponse<SalonOccupancy>>('/app/salons/me/analytics/occupancy', { params: { from, to } }),

  // Public salon booking
  getPublicMasters: (salonId: string) =>
    api.get<ApiResponse<SalonMasterData[]>>(`/public/salons/${salonId}/masters`),

  getPublicServices: (salonId: string) =>
    api.get<ApiResponse<SalonCatalogService[]>>(`/public/salons/${salonId}/services`),

  getPublicServiceMasters: (salonId: string, serviceKey: string) =>
    api.get<ApiResponse<SalonServiceOffering[]>>(`/public/salons/${salonId}/services/${encodeURIComponent(serviceKey)}/masters`),

  getPublicAnySlots: (salonId: string, date: string, serviceKey: string, sort?: string) =>
    api.get<ApiResponse<SalonAnySlot[]>>(`/public/salons/${salonId}/any-slots`, { params: { date, serviceKey, sort: sort?.toUpperCase() ?? 'EARLIEST' } }),

  // Salon booking creation
  createSalonBooking: (data: { salonId: string; salonMasterId: string; salonServiceId: string; startsAt: string; clientRequest?: string }) =>
    api.post<ApiResponse<Booking>>('/app/salons/book', data),

  // Team chat
  getTeamMessages: (page?: number, size?: number) =>
    api.get<ApiResponse<TeamChatMessage[]>>('/app/salons/me/team-chat', { params: { page: page ?? 0, size: size ?? 50 } }),

  sendTeamMessage: (data: { message: string; bookingRefId?: string; quickAction?: string }) =>
    api.post<ApiResponse<TeamChatMessage>>('/app/salons/me/team-chat', data),

  getTeamUnread: () =>
    api.get<ApiResponse<number>>('/app/salons/me/team-chat/unread'),
}

// ─── Salon Masters (virtual) ─────────────────────────────────────────────────

export interface SalonMasterSchedulePayload { dayOfWeek: string; startTime: string; endTime: string }
export interface SalonMasterServicePayload { salonServiceId: string; priceOverride?: number | null; durationOverride?: number | null }

export type SalonServiceData = { id: string; title: string; price: number; durationMinutes: number; category?: string; description?: string; autoConfirm: boolean; aftercareText?: string; sortOrder: number; active: boolean }

export const salonMastersApi = {
  list: () =>
    api.get<ApiResponse<SalonMasterData[]>>('/app/salons/me/salon-masters'),

  create: (data: { displayName: string; avatarUrl?: string; bio?: string }) =>
    api.post<ApiResponse<SalonMasterData>>('/app/salons/me/salon-masters', data),

  update: (id: string, data: { displayName?: string; avatarUrl?: string; bio?: string }) =>
    api.put<ApiResponse<SalonMasterData>>(`/app/salons/me/salon-masters/${id}`, data),

  deactivate: (id: string) =>
    api.delete<ApiResponse<null>>(`/app/salons/me/salon-masters/${id}`),

  replaceSchedule: (id: string, slots: SalonMasterSchedulePayload[]) =>
    api.put<ApiResponse<SalonMasterSchedulePayload[]>>(`/app/salons/me/salon-masters/${id}/schedule`, slots),

  replaceServices: (id: string, services: SalonMasterServicePayload[]) =>
    api.put<ApiResponse<SalonMasterServicePayload[]>>(`/app/salons/me/salon-masters/${id}/services`, services),

  listPublic: (salonId: string) =>
    api.get<ApiResponse<SalonMasterData[]>>(`/public/salons/${salonId}/masters`),

  // ── Schedule management ──
  getExceptions: (smId: string) =>
    api.get<ApiResponse<ScheduleException[]>>(`/app/salons/me/salon-masters/${smId}/schedule-exceptions`),
  upsertException: (smId: string, data: CreateScheduleExceptionRequest) =>
    api.post<ApiResponse<ScheduleException>>(`/app/salons/me/salon-masters/${smId}/schedule-exceptions`, data),
  deleteException: (smId: string, excId: string) =>
    api.delete<ApiResponse<null>>(`/app/salons/me/salon-masters/${smId}/schedule-exceptions/${excId}`),
  setVacation: (smId: string, data: SetVacationRequest) =>
    api.put<ApiResponse<{ salonMaster: SalonMasterData; affectedBookingsCount: number }>>(`/app/salons/me/salon-masters/${smId}/vacation`, data),
  setBuffer: (smId: string, bufferMinutes: number) =>
    api.put<ApiResponse<SalonMasterData>>(`/app/salons/me/salon-masters/${smId}/buffer`, { bufferMinutes }),
  getTimeBlocks: (smId: string, from: string, to: string) =>
    api.get<ApiResponse<TimeBlock[]>>(`/app/salons/me/salon-masters/${smId}/time-blocks`, { params: { from, to } }),
  createTimeBlock: (smId: string, data: { startsAt: string; endsAt: string; reason?: string }) =>
    api.post<ApiResponse<TimeBlock>>(`/app/salons/me/salon-masters/${smId}/time-blocks`, data),
  deleteTimeBlock: (smId: string, blockId: string) =>
    api.delete<ApiResponse<null>>(`/app/salons/me/salon-masters/${smId}/time-blocks/${blockId}`),
  getStats: (smId: string, from: string, to: string) =>
    api.get<ApiResponse<SalonMasterDetailStats>>(`/app/salons/me/salon-masters/${smId}/stats`, { params: { from, to } }),
}

export const salonServicesApi = {
  list: () =>
    api.get<ApiResponse<SalonServiceData[]>>('/app/salons/me/services'),

  create: (data: { title: string; price: number; durationMinutes: number; category?: string; description?: string; autoConfirm?: boolean; aftercareText?: string }) =>
    api.post<ApiResponse<SalonServiceData>>('/app/salons/me/services', data),

  update: (id: string, data: { title?: string; price?: number; durationMinutes?: number; category?: string; description?: string; autoConfirm?: boolean; aftercareText?: string; sortOrder?: number }) =>
    api.put<ApiResponse<SalonServiceData>>(`/app/salons/me/services/${id}`, data),

  delete: (id: string) =>
    api.delete<ApiResponse<null>>(`/app/salons/me/services/${id}`),
}

export interface SalonMasterData {
  id: string
  displayName: string
  avatarUrl?: string | null
  bio?: string | null
  sortOrder: number
  bufferMinutes: number
  vacationStart?: string | null
  vacationEnd?: string | null
  onVacation: boolean
  schedule: { dayOfWeek: string; startTime: string; endTime: string }[]
  services: { id?: string; salonServiceId: string; name: string; priceKopecks: number; durationMinutes: number; priceOverride?: number; durationOverride?: number }[]
  createdAt: string
}

// ─── Salon Calendar ─────────────────────────────────────────────────────────

export interface SalonCalendarColumn {
  salonMasterId: string | null
  displayName: string
  avatarUrl: string | null
  isUnassigned: boolean
  schedule: { dayOfWeek: string; startTime: string; endTime: string }[]
  bookingCount: number
  bookings: Booking[]
}

export interface SalonCalendarData {
  columns: SalonCalendarColumn[]
  totalBookings: number
  unassignedCount: number
}

export const salonCalendarApi = {
  getCalendar: (from: string, to: string, status?: string) =>
    api.get<ApiResponse<SalonCalendarData>>('/app/salons/me/calendar', { params: { from, to, status } }),

  assignMaster: (bookingId: string, salonMasterId: string | null) =>
    api.put<ApiResponse<Booking>>(`/app/bookings/${bookingId}/assign-master`, { salonMasterId }),
}

// ─── Tickets ─────────────────────────────────────────────────────────────────

export const ticketsApi = {
  create: (data: {
    type: TicketType; category?: TicketCategory; severity?: TicketSeverity;
    source?: TicketSource; bookingId?: string; message: string; subject?: string
  }) => api.post<ApiResponse<TicketDetail>>('/app/tickets', data),

  list: (params?: { status?: TicketStatus; page?: number; size?: number }) =>
    api.get<ApiResponse<SupportTicket[]>>('/app/tickets', { params }),

  getById: (id: string) =>
    api.get<ApiResponse<TicketDetail>>(`/app/tickets/${id}`),

  addReply: (id: string, message: string) =>
    api.post<ApiResponse<TicketReply>>(`/app/tickets/${id}/replies`, { message }),
}

// ─── Favorites ──────────────────────────────────────────────────────────────

export const favoritesApi = {
  list: () =>
    api.get<ApiResponse<MasterProfileSummary[]>>('/app/favorites'),

  listEnriched: () =>
    api.get<ApiResponse<import('@/types/api').FavoriteMasterCard[]>>('/app/favorites/enriched'),

  ids: () =>
    api.get<ApiResponse<string[]>>('/app/favorites/ids'),

  add: (masterId: string) =>
    api.post<ApiResponse<null>>(`/app/favorites/${masterId}`),

  remove: (masterId: string) =>
    api.delete<ApiResponse<null>>(`/app/favorites/${masterId}`),
}

export const viewerContextApi = {
  get: (masterId: string) =>
    api.get<ApiResponse<import('@/types/api').ViewerContext>>(`/app/masters/${masterId}/viewer-context`),
}

// ─── Waitlist ───────────────────────────────────────────────────────────────

export const waitlistApi = {
  add: (data: import('@/types/api').AddToWaitlistRequest) =>
    api.post<ApiResponse<import('@/types/api').WaitlistEntry>>('/app/waitlist', data),

  list: () =>
    api.get<ApiResponse<import('@/types/api').WaitlistEntry[]>>('/app/waitlist'),

  remove: (id: string) =>
    api.delete<ApiResponse<null>>(`/app/waitlist/${id}`),
}

// ─── Booking Intents ───────────────────────────────────────────────────────

export const bookingIntentsApi = {
  create: (data: { masterId: string; serviceId: string; variantId?: string; desiredStart: string }) =>
    api.post<ApiResponse<{ id: string }>>('/app/booking-intents', data),

  dismiss: (id: string) =>
    api.delete('/app/booking-intents/' + id),
}

// ─── Notifications ──────────────────────────────────────────────────────────

export const notificationsApi = {
  list: (params?: { page?: number; size?: number }) =>
    api.get<ApiResponse<InboxNotification[]>>('/app/notifications', { params }),

  unreadCount: () =>
    api.get<ApiResponse<UnreadCount>>('/app/notifications/unread-count'),

  markRead: (ids?: string[]) =>
    api.post<ApiResponse<null>>('/app/notifications/mark-read', ids ? { ids } : {}),

  getPreferences: () =>
    api.get<ApiResponse<import('@/types/api').NotificationPreferences>>('/app/notifications/preferences'),

  updatePreferences: (data: import('@/types/api').UpdateNotificationPreferences) =>
    api.put<ApiResponse<import('@/types/api').NotificationPreferences>>('/app/notifications/preferences', data),
}

// ─── Push ───────────────────────────────────────────────────────────────────

export const pushApi = {
  vapidKey: () =>
    api.get<ApiResponse<import('@/types/api').VapidPublicKey>>('/app/push/vapid-key'),

  register: (data: import('@/types/api').RegisterPushEndpoint) =>
    api.post<ApiResponse<import('@/types/api').PushEndpointInfo>>('/app/push/register', data),

  unregister: (endpoint: string) =>
    api.delete<ApiResponse<null>>('/app/push/unregister', { data: { endpoint } }),

  endpoints: () =>
    api.get<ApiResponse<import('@/types/api').PushEndpointInfo[]>>('/app/push/endpoints'),
}

// ─── Saved Payment Methods ──────────────────────────────────────────────────

export const cardsApi = {
  list: () =>
    api.get<ApiResponse<SavedPaymentMethod[]>>('/app/cards'),

  bind: (deviceId?: string) =>
    api.post<ApiResponse<BindCardResponse>>('/app/cards/bind', null, {
      headers: deviceId ? { 'X-Device-Id': deviceId } : {},
    }),

  bindingStatus: (intentId: string) =>
    api.get<ApiResponse<BindingStatus>>(`/app/cards/bind/${intentId}/status`),

  setDefault: (methodId: string) =>
    api.put<ApiResponse<null>>(`/app/cards/${methodId}/default`),

  remove: (methodId: string) =>
    api.delete<ApiResponse<null>>(`/app/cards/${methodId}`),
}

// ─── Promo Codes ────────────────────────────────────────────────────────────

export const promoCodesApi = {
  validate: (data: { code: string; serviceId: string; masterId: string; paymentMode?: string }) =>
    api.post<ApiResponse<PromoValidationResult>>('/app/promo-codes/validate', data),

  best: (serviceId: string, masterId: string, paymentMode?: string) =>
    api.get<ApiResponse<PromoValidationResult | null>>('/app/promo-codes/best', {
      params: { serviceId, masterId, ...(paymentMode ? { paymentMode } : {}) },
    }),

  mine: () =>
    api.get<ApiResponse<UserPromoCode[]>>('/app/promo-codes/mine'),
}

// ─── Gift Cards ─────────────────────────────────────────────────────────────

export const giftCardsApi = {
  purchase: (data: { amount: number; recipientEmail?: string; recipientPhone?: string; recipientName?: string; message?: string; masterId?: string }) =>
    api.post<ApiResponse<GiftCard>>('/app/gift-cards', data),

  myPurchased: () =>
    api.get<ApiResponse<GiftCard[]>>('/app/gift-cards'),

  myReceived: () =>
    api.get<ApiResponse<GiftCard[]>>('/app/gift-cards/received'),

  redeem: (code: string) =>
    api.post<ApiResponse<GiftCard>>('/app/gift-cards/redeem', { code }),

  check: (code: string) =>
    api.post<ApiResponse<GiftCardCheckResult>>('/app/gift-cards/check', { code }),
}

// ─── Packages ───────────────────────────────────────────────────────────────

export const packagesApi = {
  // Master
  create: (data: { serviceId: string; name: string; description?: string; sessionsTotal: number; price: number; validDays: number }) =>
    api.post<ApiResponse<ServicePackage>>('/app/masters/me/packages', data),

  update: (id: string, data: { serviceId: string; name: string; description?: string; sessionsTotal: number; price: number; validDays: number }) =>
    api.put<ApiResponse<ServicePackage>>(`/app/masters/me/packages/${id}`, data),

  delete: (id: string) =>
    api.delete('/app/masters/me/packages/' + id),

  myMasterPackages: () =>
    api.get<ApiResponse<ServicePackage[]>>('/app/masters/me/packages'),

  // Client
  purchase: (packageId: string) =>
    api.post<ApiResponse<ClientPackage>>(`/app/packages/${packageId}/purchase`),

  myPackages: () =>
    api.get<ApiResponse<ClientPackage[]>>('/app/packages'),

  getPackage: (id: string) =>
    api.get<ApiResponse<ClientPackage>>(`/app/packages/${id}`),

  // Public
  publicPackages: (masterId: string) =>
    api.get<ApiResponse<ServicePackage[]>>(`/public/masters/${masterId}/packages`),
}

// ─── Trusted Devices ─────────────────────────────────────────────────────────

export const devicesApi = {
  list: () =>
    api.get<ApiResponse<TrustedDevice[]>>('/app/cards/devices'),

  revoke: (deviceId: string) =>
    api.delete<ApiResponse<null>>(`/app/cards/devices/${deviceId}`),
}

// ─── CRM ────────────────────────────────────────────────────────────────────

interface PageResponse<T> {
  content: T[]
  totalElements: number
  totalPages: number
  number: number
  size: number
}

export const crmApi = {
  // Client list
  getClients: (params?: { tagId?: string; q?: string; segment?: ClientSegment; sort?: ClientSort; page?: number; size?: number }) =>
    api.get<ApiResponse<PageResponse<MasterClient>>>('/app/masters/me/clients', { params }),

  getBirthdays: (days?: number) =>
    api.get<ApiResponse<BirthdayItem[]>>('/app/masters/me/clients/birthdays', { params: { days: days ?? 7 } }),

  // Client notes
  getClientNote: (clientId: string) =>
    api.get<ApiResponse<ClientNote | null>>(`/app/masters/me/client-notes/${clientId}`),

  upsertClientNote: (clientId: string, data: {
    note?: string; alert?: string; birthday?: string;
    internalRating?: number; referralSource?: string;
    clearAlert?: boolean; clearBirthday?: boolean;
    clearInternalRating?: boolean; clearReferralSource?: boolean;
  }) =>
    api.put<ApiResponse<ClientNote>>(`/app/masters/me/client-notes/${clientId}`, data),

  deleteClientNote: (clientId: string) =>
    api.delete<ApiResponse<null>>(`/app/masters/me/client-notes/${clientId}`),

  // Tags
  getTags: () =>
    api.get<ApiResponse<CrmTag[]>>('/app/masters/me/tags'),

  createTag: (data: { name: string; color?: string }) =>
    api.post<ApiResponse<CrmTag>>('/app/masters/me/tags', data),

  updateTag: (tagId: string, data: { name?: string; color?: string }) =>
    api.put<ApiResponse<CrmTag>>(`/app/masters/me/tags/${tagId}`, data),

  deleteTag: (tagId: string) =>
    api.delete<ApiResponse<null>>(`/app/masters/me/tags/${tagId}`),

  assignTag: (clientId: string, tagId: string) =>
    api.post<ApiResponse<CrmTag>>(`/app/masters/me/client-tags/${clientId}/${tagId}`),

  removeTag: (clientId: string, tagId: string) =>
    api.delete<ApiResponse<null>>(`/app/masters/me/client-tags/${clientId}/${tagId}`),

  // Booking note
  updateBookingNote: (bookingId: string, data: { note: string | null }) =>
    api.put<ApiResponse<Booking>>(`/app/bookings/${bookingId}/note`, data),

  getClientVisits: (clientId: string) =>
    api.get<ApiResponse<ClientVisit[]>>(`/app/masters/me/clients/${clientId}/visits`),
}

// ─── Salon CRM ─────────────────────────────────────────────────────────────

export const salonCrmApi = {
  getClients: (params?: { salonMasterId?: string; tagId?: string; q?: string; segment?: ClientSegment; sort?: ClientSort; page?: number; size?: number }) =>
    api.get<ApiResponse<PageResponse<MasterClient>>>('/app/salons/me/clients', { params }),

  getBirthdays: (days?: number) =>
    api.get<ApiResponse<BirthdayItem[]>>('/app/salons/me/clients/birthdays', { params: { days: days ?? 7 } }),

  getClientVisits: (clientId: string) =>
    api.get<ApiResponse<ClientVisit[]>>(`/app/salons/me/clients/${clientId}/visits`),
}

// ─── Chat ──────────────────────────────────────────────────────────────────

export const chatApi = {
  send: (bookingId: string, data: { message: string; clientMessageId?: string }) =>
    api.post<ApiResponse<ChatMessage>>(`/app/bookings/${bookingId}/chat`, data),

  list: (bookingId: string, params?: { afterMessageId?: string; limit?: number }) =>
    api.get<ApiResponse<ChatMessagesResponse>>(`/app/bookings/${bookingId}/chat`, { params }),

  markRead: (bookingId: string) =>
    api.post<ApiResponse<{ count: number }>>(`/app/bookings/${bookingId}/chat/read`),

  info: (bookingId: string) =>
    api.get<ApiResponse<ChatThreadInfo>>(`/app/bookings/${bookingId}/chat/info`),

  report: (bookingId: string, messageId: string) =>
    api.post<ApiResponse<null>>(`/app/bookings/${bookingId}/chat/${messageId}/report`),
}

// ─── Intake Forms ──────────────────────────────────────────────────────

export const intakeApi = {
  // Master
  create: (data: { serviceId: string; name: string; questions: IntakeQuestion[] }) =>
    api.post<ApiResponse<IntakeForm>>('/app/masters/me/intake-forms', data),

  update: (id: string, data: { serviceId: string; name: string; questions: IntakeQuestion[] }) =>
    api.put<ApiResponse<IntakeForm>>(`/app/masters/me/intake-forms/${id}`, data),

  delete: (id: string) => api.delete(`/app/masters/me/intake-forms/${id}`),

  list: () => api.get<ApiResponse<IntakeForm[]>>('/app/masters/me/intake-forms'),

  getResponse: (bookingId: string) =>
    api.get<ApiResponse<IntakeResponse>>(`/app/masters/me/bookings/${bookingId}/intake`),

  // Client
  getForm: (bookingId: string) =>
    api.get<ApiResponse<IntakeForm | null>>(`/app/bookings/${bookingId}/intake-form`),

  submitResponse: (bookingId: string, answers: IntakeAnswer[]) =>
    api.post<ApiResponse<IntakeResponse>>(`/app/bookings/${bookingId}/intake-response`, { answers }),
}

