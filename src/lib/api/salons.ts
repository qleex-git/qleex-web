import { api } from './helpers'
import type {
  ApiResponse,
  Booking,
  MasterPeakTimes,
  MasterServiceBreakdown,
  Salon,
  SalonAnySlot,
  SalonCatalogService,
  SalonClientMix,
  SalonDashboardStats,
  SalonOccupancy,
  SalonServiceOffering,
  TeamChatMessage,
  ScheduleException,
  CreateScheduleExceptionRequest,
  SetVacationRequest,
  TimeBlock,
  SalonMasterDetailStats,
  UpdateSlotStepRequest,
  SalonResourceDto,
  SalonResourceKind,
  SetScheduleConfigDto,
} from '@/types/api'
import type { components } from '@/types/api-generated'

type SalonMasterDto = components['schemas']['SalonMasterDto']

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

  /**
   * Partial update of the caller's salon. The backend `UpdateSalonDto`
   * accepts all fields optionally and validates geo via
   * `GeoFieldValidator` (pair + range + address-when-coords +
   * accessNotes ≤200 + confidence 0..1).
   */
  update: (data: {
    name?: string
    logoUrl?: string
    primaryColor?: string
    description?: string
    address?: string
    shortAddress?: string
    city?: string
    latitude?: number
    longitude?: number
    precisionLevel?: 'EXACT' | 'GENERALIZED' | 'AREA' | 'NONE'
    geoSource?: 'MANUAL' | 'BROWSER' | 'GEOCODER' | 'IMPORT'
    accessNotes?: Record<string, unknown>
    landmark?: string
    fiasId?: string
    kladrId?: string
    confidence?: number
  }) =>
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

  getPublicServiceMasters: (salonId: string, serviceId: string) =>
    api.get<ApiResponse<SalonServiceOffering[]>>(`/public/salons/${salonId}/services/${serviceId}/masters`),

  getPublicAnySlots: (salonId: string, date: string, serviceId: string, sort?: string) =>
    api.get<ApiResponse<SalonAnySlot[]>>(`/public/salons/${salonId}/any-slots`, { params: { date, serviceId, sort: sort?.toUpperCase() ?? 'EARLIEST' } }),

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
  /**
   * Same body and validation as the individual master's `/app/masters/me/slot-step`
   * — `slotStepMinutes` required (5/10/15/20/30/60), `slotType` optional and
   * preserve-on-omit. Before this endpoint a salon master had no step of its own
   * at all, so the owner could only tune буфер.
   */
  setSlotStep: (smId: string, payload: UpdateSlotStepRequest) =>
    api.put<ApiResponse<SalonMasterData>>(`/app/salons/me/salon-masters/${smId}/slot-step`, payload),
  /**
   * «Тип графика» (Feature 4, V91) — WEEKLY ↔ CYCLIC rotation. Same body/validation
   * as the individual master's `/app/masters/me/schedule-config`: `scheduleType='WEEKLY'`
   * clears the rotation; `'CYCLIC'` requires the cycle* fields (400 otherwise).
   */
  setScheduleConfig: (smId: string, payload: SetScheduleConfigDto) =>
    api.put<ApiResponse<SalonMasterData>>(`/app/salons/me/salon-masters/${smId}/schedule-config`, payload),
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
  /**
   * Per-salon-master «шаг записи» (5/10/15/20/30/60) and slot-generation strategy.
   * Both are `required` on the generated DTO — never null — which is why they are
   * typed straight off it.
   *
   * ⚠️ That is a schema fact, NOT a privacy one: `SalonMasterDto` is not
   * owner-only. `GET /public/salons/{salonId}/masters` returns the very same DTO
   * (see openapi.json), so unlike `MasterProfileDto` — which masks its
   * scheduling internals on the public view — these two fields go out
   * unmasked to anonymous callers. Harmless today only because nothing public
   * READS them. Before rendering `slotType` / `slotStepMinutes` in a public
   * salon card, decide deliberately that the salon's booking-engine settings
   * are meant to be public; don't infer it from this type.
   */
  slotStepMinutes: SalonMasterDto['slotStepMinutes']
  slotType: SalonMasterDto['slotType']
  /**
   * «Тип графика» (Feature 4, V91) — WEEKLY (недельная сетка) или CYCLIC (ротация).
   * При CYCLIC заполнены `cycle*` и опциональный период; при WEEKLY все они пусты.
   * Зеркалит индивидуального мастера (`MasterProfile.scheduleType`/`cycle*`).
   */
  scheduleType: SalonMasterDto['scheduleType']
  cycleWorkDays?: SalonMasterDto['cycleWorkDays']
  cycleOffDays?: SalonMasterDto['cycleOffDays']
  cycleAnchorDate?: SalonMasterDto['cycleAnchorDate']
  cycleStartTime?: SalonMasterDto['cycleStartTime']
  cycleEndTime?: SalonMasterDto['cycleEndTime']
  scheduleEffectiveFrom?: SalonMasterDto['scheduleEffectiveFrom']
  scheduleEffectiveTo?: SalonMasterDto['scheduleEffectiveTo']
  vacationStart?: string | null
  vacationEnd?: string | null
  onVacation: boolean
  schedule: { dayOfWeek: string; startTime: string; endTime: string }[]
  // `price` is in rubles (API convention). `priceOverride` is the master-level override, also rubles.
  services: { id?: string; salonServiceId: string; name: string; price: number; durationMinutes: number; priceOverride?: number; durationOverride?: number }[]
  /** Public trust signal: AVG of this team member's APPROVED reviews (null when none). */
  rating?: number | null
  /** Count of APPROVED reviews backing `rating` (0 when none). */
  reviewCount?: number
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

  /**
   * Assign / reassign / clear the salon resource (room or equipment) a booking
   * occupies. `null` clears it. 409 «Ресурс занят в это время» when the target
   * resource already has an overlapping booking.
   */
  setBookingResource: (bookingId: string, salonResourceId: string | null) =>
    api.put<ApiResponse<Booking>>(`/app/bookings/${bookingId}/resource`, { salonResourceId }),
}

// ─── Salon Resources (rooms / equipment) ─────────────────────────────────────
// Types live in `@/types/api` (SalonResourceDto / SalonResourceKind); the barrel
// re-exports them from there so consumers can keep importing from `@/lib/api`.

export const salonResourcesApi = {
  list: () =>
    api.get<ApiResponse<SalonResourceDto[]>>('/app/salons/me/resources'),

  create: (data: { name: string; kind: SalonResourceKind }) =>
    api.post<ApiResponse<SalonResourceDto>>('/app/salons/me/resources', data),

  update: (id: string, data: { name?: string; kind?: SalonResourceKind; active?: boolean }) =>
    api.put<ApiResponse<SalonResourceDto>>(`/app/salons/me/resources/${id}`, data),

  delete: (id: string) =>
    api.delete<ApiResponse<null>>(`/app/salons/me/resources/${id}`),
}
