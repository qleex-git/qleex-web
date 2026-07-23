import { api, cleanParams } from './helpers'
import type {
  ApiResponse,
  DayAvailability,
  UpsertMasterProfileDto,
  Earnings,
  FeeStatus,
  MasterAnalyticsDashboard,
  MasterPeakTimes,
  MasterProfile,
  MasterProfileSummary,
  MasterCatalogPage,
  MasterSchedule,
  MasterService,
  MasterServiceBreakdown,
  MasterStats,
  UpdateSlotStepRequest,
  SetScheduleConfigDto,
  InventoryItem,
  UpsertInventoryItem,
  ServiceMaterial,
  ServiceMaterialLine,
  ClientImportPreview,
  ClientImportResult,
  ClientImportRevertResult,
  ClientImportInspect,
  ImportMapping,
  ImportMode,
  ImportOptions,
  PortfolioPhoto,
  PresignedUrlResponse,
  RevenueByDay,
  ScheduleException,
  CreateScheduleExceptionRequest,
  ServiceCategory,
  SetVacationRequest,
  SetVacationResult,
  ServiceVariant,
  SlotDto,
  SlugCheck,
  TimeBlock,
  RecurringBreak,
  CreateRecurringBreakRequest,
  VisitPhoto,
  AnyMasterSlot,
  MasterWaitlistEntry,
  ManualOfferResult,
  CalendarSyncAccount,
  ConnectCalendarRequest,
  CalendarPullOutcome,
  MasterPnl,
  FinanceJournal,
  MasterExpense,
  UpsertExpense,
  MasterOccupancy,
  MonthlyPnlPoint,
  StaffPayrollRow,
  PayrollConfig,
  UpsertPayrollConfig,
  PayrollStatement,
  InventoryMovement,
  ReceiveStock,
  Supplier,
  UpsertSupplier,
} from '@/types/api'

/**
 * Master finance endpoints take Instant query params (DATE_TIME), but the
 * shared date-range picker yields `YYYY-MM-DD`. Convert a day to a UTC instant;
 * `endExclusive` advances to the next midnight so [from, to) covers the whole
 * `to` day (matching the inclusive-day semantics of the analytics endpoints).
 */
function dayToInstant(day: string, endExclusive = false): string {
  const d = new Date(`${day}T00:00:00.000Z`)
  if (endExclusive) d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString()
}

export const mastersApi = {
  list: (params: {
    city?: string; salonId?: string; q?: string; sort?: string;
    category?: string; priceMin?: number; priceMax?: number;
    minRating?: number; availableToday?: boolean;
    latitude?: number; longitude?: number; radiusKm?: number;
    /**
     * Viewport bounding box — `"minLat,minLng,maxLat,maxLng"`. Composes
     * AND with `radiusKm` when both are present; server caps at 500
     * results. Derive the string via `bboxQueryParam(bbox)` from
     * `@/lib/location/clustering` so precision stays consistent between
     * call sites.
     */
    bbox?: string;
    specialization?: string;
    /** Named metro station — exact, case-insensitive. Moscow-only data today. */
    metro?: string;
    /** Named city district — exact, case-insensitive. Moscow-only data today. */
    district?: string;
    /** Явный opt-in ярусной выдачи (чипы «Популярные услуги»); работает только вместе с q+category. */
    tiered?: boolean;
  } = {}) =>
    api.get<ApiResponse<MasterProfileSummary[]>>('/public/masters', {
      params: cleanParams({
        city: params.city,
        salonId: params.salonId,
        q: params.q,
        // EARLIEST_AVAILABLE only exists on the availability endpoint — never
        // forward it to the plain list (it would otherwise silently fall back).
        sort: params.sort && params.sort !== 'DEFAULT' && params.sort !== 'EARLIEST_AVAILABLE' ? params.sort : undefined,
        category: params.category,
        priceMin: params.priceMin,
        priceMax: params.priceMax,
        minRating: params.minRating,
        availableToday: params.availableToday || undefined,
        latitude: params.latitude,
        longitude: params.longitude,
        radiusKm: params.radiusKm,
        bbox: params.bbox,
        specialization: params.specialization,
        metro: params.metro,
        district: params.district,
        tiered: params.tiered || undefined,
      }),
    }),

  /**
   * Slot-accurate availability catalog: masters with a real free slot on
   * `availableDate`, optionally within `timesOfDay` windows ("morning",
   * "afternoon", "evening"). Returns a paginated {@link MasterCatalogPage}.
   */
  availability: (params: {
    availableDate: string; timesOfDay?: string[]; page?: number; size?: number;
    city?: string; salonId?: string; q?: string; sort?: string;
    category?: string; priceMin?: number; priceMax?: number;
    minRating?: number; latitude?: number; longitude?: number; radiusKm?: number; bbox?: string; specialization?: string;
    metro?: string; district?: string;
  }) =>
    api.get<ApiResponse<MasterCatalogPage>>('/public/masters/availability', {
      params: cleanParams({
        availableDate: params.availableDate,
        timesOfDay: params.timesOfDay?.length ? params.timesOfDay.join(',') : undefined,
        page: params.page,
        size: params.size,
        city: params.city,
        salonId: params.salonId,
        q: params.q,
        sort: params.sort && params.sort !== 'DEFAULT' ? params.sort : undefined,
        category: params.category,
        priceMin: params.priceMin,
        priceMax: params.priceMax,
        minRating: params.minRating,
        latitude: params.latitude,
        longitude: params.longitude,
        radiusKm: params.radiusKm,
        bbox: params.bbox,
        specialization: params.specialization,
        metro: params.metro,
        district: params.district,
      }),
    }),

  getById: (id: string) =>
    api.get<ApiResponse<MasterProfile>>(`/public/masters/${id}`),

  getSlots: (id: string, date: string, serviceId: string, variantId?: string, additionalServiceIds?: string[]) =>
    api.get<ApiResponse<SlotDto[]>>(`/public/masters/${id}/slots`, {
      // Combo bookings: send the full service set as a single comma-joined
      // `serviceIds` param (Spring binds List<UUID> from comma-split) so slot
      // availability reserves the combined duration. The endpoint rejects
      // serviceId + serviceIds together, so send only one.
      params: additionalServiceIds && additionalServiceIds.length > 0
        ? cleanParams({ date, serviceIds: [serviceId, ...additionalServiceIds].join(','), variantId })
        : cleanParams({ date, serviceId, variantId }),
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

  getMyFeeStatus: () => api.get<ApiResponse<FeeStatus>>('/app/masters/me/fee-status'),

  // `cityPending` ("моего города нет в списке") is now part of the generated
  // schema (required boolean, defaults to false server-side).
  createProfile: (data: UpsertMasterProfileDto) =>
    api.post<ApiResponse<MasterProfile>>('/app/masters/me', data),

  updateProfile: (data: UpsertMasterProfileDto) =>
    api.put<ApiResponse<MasterProfile>>('/app/masters/me', data),

  /**
   * Targeted buffer-only update. updateProfile is FULL-REPLACE, so the schedule
   * page MUST NOT route a partial payload through it (it wiped address/geo/
   * socials/specialization). This endpoint mutates only bufferMinutes.
   */
  updateBuffer: (bufferMinutes: number) =>
    api.put<ApiResponse<MasterProfile>>('/app/masters/me/buffer', { bufferMinutes }),

  /**
   * feature #13 — targeted anti-burnout daily-cap update (same targeted-endpoint rationale as
   * updateBuffer). `0` = «Без лимита» (backend stores NULL); `1..50` = the cap.
   */
  updateMaxBookingsPerDay: (maxBookingsPerDay: number) =>
    api.put<ApiResponse<MasterProfile>>('/app/masters/me/max-bookings-per-day', { maxBookingsPerDay }),

  /**
   * Targeted «шаг записи» update (V83). Same targeted-endpoint rationale as
   * updateBuffer — this is what lets the control live on /master/schedule next
   * to буфер and лимит записей instead of inside the full-replace profile form.
   * The field is REQUIRED here (unlike the preserve-on-omit upsert): the call
   * exists to set it, so null is a 400, not a no-op.
   *
   * `slotType` rides the SAME endpoint and stays optional/preserve-on-omit —
   * `{ slotStepMinutes: 30 }` alone is still a valid body.
   */
  updateSlotStep: (payload: UpdateSlotStepRequest) =>
    api.put<ApiResponse<MasterProfile>>('/app/masters/me/slot-step', payload),

  /**
   * Feature 4 — targeted «тип графика» update (WEEKLY per-day grid vs a
   * CYCLIC N-on/M-off rotation). Same targeted-endpoint rationale as
   * updateSlotStep / updateBuffer: never route this through the FULL-REPLACE
   * updateProfile (it wiped address/geo/socials). `scheduleType='WEEKLY'` clears
   * the rotation; `'CYCLIC'` requires the cycle* fields (400 otherwise).
   */
  updateScheduleConfig: (payload: SetScheduleConfigDto) =>
    api.put<ApiResponse<MasterProfile>>('/app/masters/me/schedule-config', payload),

  /**
   * V41 — Master signup wizard step «выбор формы регистрации». Sets
   * tax_status (NPD/IP/OOO) and ИНН after checksum validation.
   * Idempotent rejection if already declared (must use admin endpoint
   * to change — audit evidence for tax disputes).
   */
  declareTaxStatus: (data: { taxStatus: 'NPD' | 'IP' | 'OOO'; inn: string }) =>
    api.post<ApiResponse<MasterProfile>>('/app/masters/me/tax-status', data),

  // ─── ФНС НПД partner integration (Sprint 4 master-onboarding) ──────────

  fnsBindIntent: () =>
    api.post<ApiResponse<{
      status: 'NOT_BOUND' | 'PENDING' | 'BOUND' | 'REVOKED' | 'FAILED'
      partnerName: string
      partnerInn: string
      instructions: string[]
      requestedPermissions: string[]
      expiresAt: string
      ready: boolean
    }>>('/app/masters/me/fns/bind/intent', null),

  fnsStatus: () =>
    api.get<ApiResponse<{
      status: 'NOT_BOUND' | 'PENDING' | 'BOUND' | 'REVOKED' | 'FAILED'
      boundAt: string | null
      revokedAt: string | null
      grantedPermissions: string[]
      lastVerifiedAt: string | null
      bindIntentAt: string | null
      partnerCertConfigured: boolean
    }>>('/app/masters/me/fns/status'),

  fnsCancelBind: () =>
    api.delete<ApiResponse<{
      status: 'NOT_BOUND' | 'PENDING' | 'BOUND' | 'REVOKED' | 'FAILED'
      boundAt: string | null
      revokedAt: string | null
      grantedPermissions: string[]
      lastVerifiedAt: string | null
      bindIntentAt: string | null
      partnerCertConfigured: boolean
    }>>('/app/masters/me/fns/bind'),

  addService: (data: { title: string; price: number; durationMinutes: number; category?: ServiceCategory; description?: string; autoConfirm?: boolean; aftercareText?: string; rebookIntervalDays?: number }) =>
    api.post<ApiResponse<MasterService>>('/app/masters/me/services', data),

  updateService: (id: string, data: { title: string; price: number; durationMinutes: number; category?: ServiceCategory; description?: string; autoConfirm?: boolean; aftercareText?: string; rebookIntervalDays?: number }) =>
    api.put<ApiResponse<MasterService>>(`/app/masters/me/services/${id}`, data),

  deleteService: (id: string, force = false) =>
    api.delete<ApiResponse<null>>(`/app/masters/me/services/${id}`, { params: force ? { force: true } : {} }),

  reorderServices: (serviceIds: string[]) =>
    api.put<ApiResponse<MasterService[]>>(`/app/masters/me/services/reorder`, { serviceIds }),

  replaceSchedule: (slots: Array<{ dayOfWeek: string; startTime: string; endTime: string }>) =>
    api.put<ApiResponse<MasterSchedule[]>>('/app/masters/me/schedule', { slots }),

  addPortfolioPhoto: (data: { url: string; sortOrder?: number; storageKey?: string }) =>
    api.post<ApiResponse<PortfolioPhoto>>('/app/masters/me/portfolio', data),

  getPresignedUploadUrl: (contentType: string, fileSize: number, purpose?: 'portfolio' | 'chat') =>
    api.post<ApiResponse<PresignedUrlResponse>>('/app/upload/presigned-url', { contentType, fileSize, ...(purpose ? { purpose } : {}) }),

  deletePortfolioPhoto: (id: string) =>
    api.delete<ApiResponse<null>>(`/app/masters/me/portfolio/${id}`),

  reorderPortfolio: (photoIds: string[]) =>
    api.put<ApiResponse<PortfolioPhoto[]>>(`/app/masters/me/portfolio/reorder`, { photoIds }),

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

  // T1.5 — recurring breaks (create returns one row per selected weekday)
  listRecurringBreaks: () =>
    api.get<ApiResponse<RecurringBreak[]>>('/app/masters/me/recurring-breaks'),

  createRecurringBreak: (data: CreateRecurringBreakRequest) =>
    api.post<ApiResponse<RecurringBreak[]>>('/app/masters/me/recurring-breaks', data),

  deleteRecurringBreak: (id: string) =>
    api.delete('/app/masters/me/recurring-breaks/' + id),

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

  // T1.2 "no lock-in" — FULL, UNMASKED export of the master's own base (raw phone/email).
  // The backend gates this behind a step-up re-auth, so this MUST be called from inside a
  // `useStepUp().runWithStepUp(...)` callback (a fresh OTP marker has to be planted first).
  // `xlsx` additionally carries the VISIT HISTORY on its own sheet — the half of "no lock-in" a flat
  // CSV cannot express. Both formats share the same hourly quota server-side.
  exportClientsFull: (format: 'csv' | 'xlsx' = 'csv') =>
    api.get<ArrayBuffer>(`/app/masters/me/clients/export/full?format=${format}`, { responseType: 'arraybuffer' }),

  // T2.1 — the master's own waitlist queue for one day (ACTIVE + OFFERED, FIFO). `date` = 'yyyy-MM-dd'.
  getWaitlistForDate: (date: string) =>
    api.get<ApiResponse<MasterWaitlistEntry[]>>('/app/masters/me/waitlist', { params: { date } }),

  // T2.1 — offer an idle gap on `date` to the top eligible client in the queue (engine ranks). No body.
  offerWaitlistForDate: (date: string) =>
    api.post<ApiResponse<ManualOfferResult>>('/app/masters/me/waitlist/offer', null, { params: { date } }),

  // ─── Calendar sync (T2.2) — gated by backend app.calendarsync.enabled (404 when off) ──
  listCalendarSync: () =>
    api.get<ApiResponse<CalendarSyncAccount[]>>('/app/masters/me/calendar-sync'),
  connectCalendarSync: (data: ConnectCalendarRequest) =>
    api.post<ApiResponse<CalendarSyncAccount>>('/app/masters/me/calendar-sync/connect', data),
  disconnectCalendarSync: (id: string) =>
    api.delete<ApiResponse<null>>(`/app/masters/me/calendar-sync/${id}`),
  syncCalendarNow: (id: string) =>
    api.post<ApiResponse<CalendarPullOutcome>>(`/app/masters/me/calendar-sync/${id}/sync`, null),

  // ─── Client-base import (T1.2) — gated by backend app.clients.import.enabled ──
  // Multipart. The shared `api` instance defaults to Content-Type: application/json, so we override
  // it per-call and let axios fill the multipart boundary for the FormData body.
  // The mapping travels as a JSON string in a multipart field — the body itself is the file.
  // Omitted when the master accepted the automatic guess, so the backend keeps guessing.
  // The mode matters here too: /inspect filters the offered fields to what that mode can actually
  // use, so inspecting without it would offer client-card fields a visits import silently discards.
  inspectClientImport: (file: File, mapping?: ImportMapping, options?: ImportOptions) => {
    const fd = new FormData()
    fd.append('file', file)
    if (mapping) fd.append('mapping', JSON.stringify(mapping))
    if (options) fd.append('options', JSON.stringify(options))
    return api
      .post<ApiResponse<ClientImportInspect>>('/app/masters/me/clients/import/inspect', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then(r => r.data.data!)
  },

  // The preview needs the options too: VISITS mode classifies rows completely differently, so a
  // preview computed in the wrong mode would show an outcome the commit will not produce.
  importClientsPreview: (file: File, mapping?: ImportMapping, options?: ImportOptions) => {
    const fd = new FormData()
    fd.append('file', file)
    if (mapping) fd.append('mapping', JSON.stringify(mapping))
    if (options) fd.append('options', JSON.stringify(options))
    return api
      .post<ApiResponse<ClientImportPreview>>('/app/masters/me/clients/import/preview', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then(r => r.data.data!)
  },

  /** Blank template for masters with nothing to export. Returns the raw file (not ApiResponse-wrapped). */
  downloadClientImportTemplate: (format: 'xlsx' | 'csv' = 'xlsx', mode: ImportMode = 'CLIENTS') =>
    api
      .get<Blob>(`/app/masters/me/clients/import/template?format=${format}&mode=${mode}`, { responseType: 'blob' })
      .then(r => r.data),

  // `consentConfirmed` is the master's 152-ФЗ attestation from the upload screen — the backend
  // rejects the commit without it (it defaults to false server-side, so it must be sent explicitly).
  importClientsCommit: (
    file: File,
    idempotencyKey: string,
    consentConfirmed: boolean,
    mapping?: ImportMapping,
    options?: ImportOptions,
  ) => {
    const fd = new FormData()
    fd.append('file', file)
    fd.append('idempotencyKey', idempotencyKey)
    fd.append('consentConfirmed', String(consentConfirmed))
    if (mapping) fd.append('mapping', JSON.stringify(mapping))
    if (options) fd.append('options', JSON.stringify(options))
    return api
      .post<ApiResponse<ClientImportResult>>('/app/masters/me/clients/import/commit', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then(r => r.data.data!)
  },

  importClientsRevert: (batchId: string) =>
    api
      .post<ApiResponse<ClientImportRevertResult>>(`/app/masters/me/clients/import/${batchId}/revert`)
      .then(r => r.data.data!),

  // Service variants
  createVariant: (serviceId: string, data: { name: string; price: number; durationMinutes: number }) =>
    api.post<ApiResponse<ServiceVariant>>(`/app/masters/me/services/${serviceId}/variants`, data),

  updateVariant: (serviceId: string, variantId: string, data: { name: string; price: number; durationMinutes: number }) =>
    api.put<ApiResponse<ServiceVariant>>(`/app/masters/me/services/${serviceId}/variants/${variantId}`, data),

  deleteVariant: (serviceId: string, variantId: string) =>
    api.delete(`/app/masters/me/services/${serviceId}/variants/${variantId}`),

  // ─── Inventory / materials (#11) — gated by backend app.inventory.enabled ──
  getInventoryItems: () =>
    api.get<ApiResponse<InventoryItem[]>>('/app/masters/me/inventory/items'),

  getInventoryMovements: () =>
    api.get<ApiResponse<InventoryMovement[]>>('/app/masters/me/inventory/movements').then(r => r.data.data),

  receiveStock: (itemId: string, data: ReceiveStock) =>
    api.post<ApiResponse<InventoryItem>>(`/app/masters/me/inventory/items/${itemId}/receive`, data),

  getSuppliers: () =>
    api.get<ApiResponse<Supplier[]>>('/app/masters/me/inventory/suppliers').then(r => r.data.data),

  createSupplier: (data: UpsertSupplier) =>
    api.post<ApiResponse<Supplier>>('/app/masters/me/inventory/suppliers', data),

  deleteSupplier: (id: string) =>
    api.delete<ApiResponse<void>>(`/app/masters/me/inventory/suppliers/${id}`),

  createInventoryItem: (data: UpsertInventoryItem) =>
    api.post<ApiResponse<InventoryItem>>('/app/masters/me/inventory/items', data),

  updateInventoryItem: (id: string, data: UpsertInventoryItem) =>
    api.put<ApiResponse<InventoryItem>>(`/app/masters/me/inventory/items/${id}`, data),

  deleteInventoryItem: (id: string) =>
    api.delete<ApiResponse<null>>(`/app/masters/me/inventory/items/${id}`),

  getServiceMaterials: (serviceId: string) =>
    api.get<ApiResponse<ServiceMaterial[]>>(`/app/masters/me/inventory/services/${serviceId}/materials`),

  setServiceMaterials: (serviceId: string, materials: ServiceMaterialLine[]) =>
    api.put<ApiResponse<ServiceMaterial[]>>(`/app/masters/me/inventory/services/${serviceId}/materials`, { materials }),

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

  getMasterOccupancy: (from: string, to: string) =>
    api.get<ApiResponse<MasterOccupancy>>('/app/masters/me/analytics/occupancy', { params: { from, to } }).then(r => r.data.data),

  // Finance (Фазы 3/6) — gated by app.finance.expenses.enabled (404 when off)
  getFinancePnl: (from: string, to: string) =>
    api.get<ApiResponse<MasterPnl>>('/app/masters/me/finance/pnl', {
      params: { from: dayToInstant(from), to: dayToInstant(to, true) },
    }).then(r => r.data.data),

  getFinanceJournal: (from: string, to: string) =>
    api.get<ApiResponse<FinanceJournal>>('/app/masters/me/finance/journal', {
      params: { from: dayToInstant(from), to: dayToInstant(to, true) },
    }).then(r => r.data.data),

  getFinancePnlMonthly: (months = 12) =>
    api.get<ApiResponse<MonthlyPnlPoint[]>>('/app/masters/me/finance/pnl/monthly', {
      params: { months },
    }).then(r => r.data.data),

  getExpenses: (from: string, to: string) =>
    api.get<ApiResponse<MasterExpense[]>>('/app/masters/me/expenses', {
      params: { from: dayToInstant(from), to: dayToInstant(to, true) },
    }).then(r => r.data.data),

  createExpense: (data: UpsertExpense) =>
    api.post<ApiResponse<MasterExpense>>('/app/masters/me/expenses', data),

  updateExpense: (id: string, data: UpsertExpense) =>
    api.put<ApiResponse<MasterExpense>>(`/app/masters/me/expenses/${id}`, data),

  deleteExpense: (id: string) =>
    api.delete<ApiResponse<void>>(`/app/masters/me/expenses/${id}`),

  // Payroll (Фаза 4) — salon-owner only, gated by app.finance.payroll.enabled (404 when off)
  getPayrollStaff: () =>
    api.get<ApiResponse<StaffPayrollRow[]>>('/app/masters/me/payroll/staff').then(r => r.data.data),

  setPayrollConfig: (salonMasterId: string, data: UpsertPayrollConfig) =>
    api.put<ApiResponse<PayrollConfig>>(`/app/masters/me/payroll/staff/${salonMasterId}/config`, data),

  generatePayrollStatement: (salonMasterId: string, from: string, to: string) =>
    api.post<ApiResponse<PayrollStatement>>('/app/masters/me/payroll/statements', null, {
      params: { salonMasterId, from: dayToInstant(from), to: dayToInstant(to, true) },
    }),

  getPayrollStatements: (salonMasterId: string) =>
    api.get<ApiResponse<PayrollStatement[]>>('/app/masters/me/payroll/statements', {
      params: { salonMasterId },
    }).then(r => r.data.data),
}
