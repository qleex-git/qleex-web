import { api } from './helpers'
import type {
  ApiResponse,
  SavedPaymentMethod,
  BindCardResponse,
  BindingStatus,
  TrustedDevice,
  PromoValidationResult,
  UserPromoCode,
  GiftCard,
  GiftCardCheckResult,
  ServicePackage,
  ClientPackage,
} from '@/types/api'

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

  // Tier 2 #8 — master issues a package to an existing client as a cash/off-platform abonement
  // (no online payment). 404s while app.packages.manual-issue.enabled is off.
  issue: (packageId: string, clientId: string) =>
    api.post<ApiResponse<ClientPackage>>(`/app/masters/me/packages/${packageId}/issue`, { clientId }),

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
