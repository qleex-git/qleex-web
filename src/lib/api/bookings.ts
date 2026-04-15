import { api } from './helpers'
import type {
  ApiResponse,
  Booking,
  SlotDto,
} from '@/types/api'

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
