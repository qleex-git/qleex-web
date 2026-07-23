import { api } from './helpers'
import type {
  ApiResponse,
  Booking,
  CreateBookingDto,
  SlotDto,
} from '@/types/api'

export const bookingsApi = {
  create: (data: CreateBookingDto) =>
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

  // MASTER in-place drag-to-reschedule. `moveId` is a client-generated UUID the
  // backend dedupes on (deferred-undo flush + retry safe). `notifyClient` only fires
  // the client notification on a real commit. Distinct from `reschedule` (client
  // cancel+recreate w/ payment).
  // `validateOnly=true` is a backend-supported dry-run (200 bookable / 409 clash, no
  // mutation) — kept on the contract but NOT FE-wired: the live overlap-ghost uses the
  // client-side interval index (hasIntervalConflict), with the commit gist-409 as arbiter.
  move: (
    bookingId: string,
    data: { startsAt: string; moveId: string; durationMinutes?: number; notifyClient?: boolean; validateOnly?: boolean },
  ) =>
    api.post<ApiResponse<Booking>>(`/app/bookings/${bookingId}/move`, data),

  // MASTER walk-in (client physically present). Identify by existing clientId OR clientPhone
  // (+ optional name); find-or-creates a phone-stub. No @Future on startsAt.
  walkIn: (data: {
    serviceId: string
    additionalServiceIds?: string[]
    startsAt: string
    clientId?: string
    clientName?: string
    clientPhone?: string
    clientRequest?: string
    notifyClient?: boolean
    /** T0.4 — salon owner logging a walk-in for one of their salon's masters. */
    salonMasterId?: string
    /** Salon rooms/resources — the room/equipment this walk-in occupies (owner-only). */
    salonResourceId?: string | null
  }) =>
    api.post<ApiResponse<Booking>>('/app/bookings/walk-in', data),

  getCalendar: (bookingId: string) =>
    api.get<ArrayBuffer>(`/app/bookings/${bookingId}/calendar`, { responseType: 'arraybuffer' }),

  getRescheduleSuggestions: (bookingId: string) =>
    api.get<ApiResponse<SlotDto[]>>(`/app/bookings/${bookingId}/reschedule-suggestions`),
}
