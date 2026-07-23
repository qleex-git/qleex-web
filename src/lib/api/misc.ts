import { api } from './helpers'
import type { BulkFavoritesOutcome } from '../guest-favorites'
import type {
  ApiResponse,
  MasterProfileSummary,
  SupportTicket,
  TicketCategory,
  TicketDetail,
  TicketReply,
  TicketSeverity,
  TicketSource,
  TicketStatus,
  TicketType,
  Booking,
  BirthdayItem,
  BlockedClientDto,
  ClientNote,
  ClientSort,
  ClientSegment,
  ClientVisit,
  CrmTag,
  MasterClient,
  ChatMessage,
  ChatMessagesResponse,
  ChatThreadInfo,
  IntakeAnswer,
  IntakeForm,
  IntakeQuestion,
  IntakeResponse,
} from '@/types/api'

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

  rate: (id: string, score: number, comment?: string) =>
    api.post<ApiResponse<void>>(`/app/tickets/${id}/rating`, { score, ...(comment ? { comment } : {}) }),
}

export const abuseApi = {
  report: (body: { targetType: 'USER' | 'MASTER' | 'BOOKING_CHAT' | 'REVIEW'; targetUserId?: string; contextId?: string; reason: string }) =>
    api.post<ApiResponse<unknown>>('/app/abuse-reports', body),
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

  /**
   * Bulk add — one transaction, one cache eviction, one milestone pass server-side.
   * Always 200 with per-id verdicts (a merge must not fail wholesale because one
   * master was deleted or banned). Capped at 100 ids; more is a 400.
   */
  addBulk: (masterIds: string[]) =>
    api.post<ApiResponse<BulkFavoritesOutcome>>('/app/favorites/bulk', { masterIds }),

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

  // #12 Инкр.3 — race-safe one-tap claim of an OFFERED slot → books the client.
  claim: (id: string) =>
    api.post<ApiResponse<import('@/types/api').Booking>>(`/app/waitlist/${id}/claim`),
}

// ─── Booking Intents ───────────────────────────────────────────────────────

export const bookingIntentsApi = {
  create: (data: { masterId: string; serviceId: string; variantId?: string; desiredStart: string }) =>
    api.post<ApiResponse<{ id: string }>>('/app/booking-intents', data),

  dismiss: (id: string) =>
    api.delete('/app/booking-intents/' + id),
}

// ─── CRM ────────────────────────────────────────────────────────────────────

interface PageResponse<T> {
  content: T[]
  totalElements: number
  totalPages: number
  number: number
  size: number
}

/** Walk-in dup-lookup result. Null when the phone isn't one of the master's clients (scoped). */
export interface ClientLookup {
  clientId: string
  name?: string
  maskedPhone: string
  lastVisitAt?: string
  completedVisits: number
  lastServiceId?: string
  // feature #1 «Депозит по риску» — booking-time reliability signal. All null when the backend
  // deposit-risk feature is off (app.deposit.risk.enabled). recommendedDepositPercent = what a
  // deposit WOULD be (charged only once payments are live).
  reliabilityRisk?: 'LOW' | 'MEDIUM' | 'HIGH' | null
  noShowCount?: number | null
  lateCancelCount?: number | null
  recommendedDepositPercent?: number | null
}

/**
 * feature #1 «Депозит по риску» — the no-show reliability signal for a single client, for the CRM
 * card. The API returns null (→ no badge) when the deposit-risk feature is off or the client isn't
 * one of this master's. Fields are non-null here (unlike the optional ones on {@link ClientLookup})
 * because the object only exists when there IS a signal to show.
 */
export interface ClientReliability {
  reliabilityRisk: 'LOW' | 'MEDIUM' | 'HIGH'
  noShowCount: number
  lateCancelCount: number
  recommendedDepositPercent: number
}

export const crmApi = {
  // Client list
  getClients: (params?: { tagId?: string; q?: string; segment?: ClientSegment; sort?: ClientSort; page?: number; size?: number }) =>
    api.get<ApiResponse<PageResponse<MasterClient>>>('/app/masters/me/clients', { params }),

  // Walk-in dup-detection: is this phone already one of my clients? (scoped + rate-limited)
  lookupByPhone: (phone: string) =>
    api.get<ApiResponse<ClientLookup | null>>('/app/masters/me/clients/lookup', { params: { phone } }),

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

  // feature #1 «Депозит по риску» — lazy no-show reliability signal for the CRM client card.
  getClientReliability: (clientId: string) =>
    api.get<ApiResponse<ClientReliability | null>>(`/app/masters/me/clients/${clientId}/reliability`),

  // «Чёрный список» — clients this master blocked from ONLINE self-booking. Walk-ins (the master's
  // own action) are never affected — the block only refuses the client's own online booking server-side.
  getBlockedClients: () =>
    api.get<ApiResponse<BlockedClientDto[]>>('/app/masters/me/clients/blocked'),

  // Idempotent: re-blocking an already-blocked client updates the reason. 400 if not one of my clients.
  blockClient: (clientId: string, reason?: string | null) =>
    api.post<ApiResponse<BlockedClientDto>>(`/app/masters/me/clients/${clientId}/block`, { reason: reason ?? null }),

  // No-op if the client was not blocked.
  unblockClient: (clientId: string) =>
    api.delete<ApiResponse<null>>(`/app/masters/me/clients/${clientId}/block`),
}

// ─── Retention / «Возврат клиентов» ──────────────────────────────────────────

export const retentionApi = {
  /** Recovered ₽ + counts for the period + how many at-risk clients are ready to remind. */
  summary: (days = 30) =>
    api.get<ApiResponse<import('@/types/api').RetentionSummary>>('/app/masters/me/retention/summary', { params: { days } }),

  /** One-tap win-back to all currently-eligible at-risk clients (cooldown/opt-out/quiet-hours honored). */
  remind: () =>
    api.post<ApiResponse<import('@/types/api').RemindResult>>('/app/masters/me/retention/remind'),
}

// ─── Salon CRM ─────────────────────────────────────────────────────────────

export const salonCrmApi = {
  getClients: (params?: { salonMasterId?: string; tagId?: string; q?: string; segment?: ClientSegment; sort?: ClientSort; page?: number; size?: number }) =>
    api.get<ApiResponse<PageResponse<MasterClient>>>('/app/salons/me/clients', { params }),

  getBirthdays: (days?: number) =>
    api.get<ApiResponse<BirthdayItem[]>>('/app/salons/me/clients/birthdays', { params: { days: days ?? 7 } }),

  getClientVisits: (clientId: string) =>
    api.get<ApiResponse<ClientVisit[]>>(`/app/salons/me/clients/${clientId}/visits`),

  exportClients: () =>
    api.get<ArrayBuffer>('/app/salons/me/clients/export', { responseType: 'arraybuffer' }),
}

// ─── Chat ──────────────────────────────────────────────────────────────────

export const chatApi = {
  send: (bookingId: string, data: {
    message: string; clientMessageId?: string
    attachmentObjectKey?: string; attachmentContentType?: string
    attachmentWidth?: number; attachmentHeight?: number
  }) =>
    api.post<ApiResponse<ChatMessage>>(`/app/bookings/${bookingId}/chat`, data),

  list: (bookingId: string, params?: { afterMessageId?: string; limit?: number }) =>
    api.get<ApiResponse<ChatMessagesResponse>>(`/app/bookings/${bookingId}/chat`, { params }),

  markRead: (bookingId: string) =>
    api.post<ApiResponse<{ count: number }>>(`/app/bookings/${bookingId}/chat/read`),

  info: (bookingId: string) =>
    api.get<ApiResponse<ChatThreadInfo>>(`/app/bookings/${bookingId}/chat/info`),

  report: (bookingId: string, messageId: string) =>
    api.post<ApiResponse<null>>(`/app/bookings/${bookingId}/chat/${messageId}/report`),

  // Unified inbox (M1 backend): conversation list + aggregate unread badge.
  threads: (params?: { page?: number; size?: number; q?: string; filter?: 'all' | 'unread' | 'archived' }) =>
    api.get<ApiResponse<import('@/types/api').ChatInboxPage>>('/app/chat/threads', { params }),

  unreadTotal: () =>
    api.get<ApiResponse<{ count: number }>>('/app/chat/unread-total'),

  // M8 — per-thread inbox prefs (toggle). Returns { muted, pinned, archived }.
  toggleThreadPref: (bookingId: string, action: 'mute' | 'pin' | 'archive') =>
    api.post<ApiResponse<{ muted: boolean; pinned: boolean; archived: boolean }>>(`/app/chat/threads/${bookingId}/${action}`),

  // D — pair-level block/unblock (the other participant, across all bookings).
  block: (bookingId: string) => api.post<ApiResponse<null>>(`/app/chat/threads/${bookingId}/block`),
  unblock: (bookingId: string) => api.post<ApiResponse<null>>(`/app/chat/threads/${bookingId}/unblock`),

  // ── Pair-chat (relationship threads; bookingless). Behind app.chat.pair-chat.enabled ──

  /** Master initiates (or continues) a direct chat with an existing client. Returns { threadId, message }. */
  openClientChat: (clientId: string, data: {
    message: string; clientMessageId?: string
    attachmentObjectKey?: string; attachmentContentType?: string
    attachmentWidth?: number; attachmentHeight?: number
  }) =>
    api.post<ApiResponse<import('@/types/api').OpenDirectChatResult>>(`/app/masters/me/clients/${clientId}/chat`, data),

  /** Reply into an existing thread by threadId (relationship OR booking; both participants). */
  sendByThread: (threadId: string, data: {
    message: string; clientMessageId?: string
    attachmentObjectKey?: string; attachmentContentType?: string
    attachmentWidth?: number; attachmentHeight?: number
  }) =>
    api.post<ApiResponse<ChatMessage>>(`/app/chat/threads/${threadId}/messages`, data),

  listByThread: (threadId: string, params?: { afterMessageId?: string; limit?: number }) =>
    api.get<ApiResponse<ChatMessagesResponse>>(`/app/chat/threads/${threadId}/messages`, { params }),

  markReadByThread: (threadId: string) =>
    api.post<ApiResponse<{ count: number }>>(`/app/chat/threads/${threadId}/messages/read`),

  infoByThread: (threadId: string) =>
    api.get<ApiResponse<ChatThreadInfo>>(`/app/chat/threads/${threadId}/info`),

  /** Report a message in a relationship (pair-chat) thread → SAFETY support ticket. */
  reportByThread: (threadId: string, messageId: string) =>
    api.post<ApiResponse<null>>(`/app/chat/threads/${threadId}/messages/${messageId}/report`),
}

// ─── Master quick-reply templates ────────────────────────────────────────────

export interface QuickReply { id: string; text: string; isDefault: boolean }

export const quickRepliesApi = {
  list: () => api.get<ApiResponse<QuickReply[]>>('/app/masters/me/quick-replies'),
  create: (text: string) => api.post<ApiResponse<QuickReply>>('/app/masters/me/quick-replies', { text }),
  remove: (id: string) => api.delete<ApiResponse<null>>(`/app/masters/me/quick-replies/${id}`),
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
