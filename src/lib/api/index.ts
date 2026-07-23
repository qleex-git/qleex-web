// ─── Domain API modules ─────────────────────────────────────────────────────
// Split from the monolithic api.ts for maintainability.
// Each domain file exports its own API object(s) and types.

export { authApi } from './auth'
export { citiesApi, type CityDto } from './cities'
export { landmarksApi, type LandmarkOption, type LandmarkType } from './landmarks'
export { cityWaitlistApi, type CityWaitlistSubscription } from './city-waitlist'
export { mastersApi } from './masters'
export { bookingsApi } from './bookings'
export { reviewsApi, type ReviewSummary, type RatingCount, type ReviewShowcase, type ShowcaseReview, type ReviewStats } from './reviews'
export { payoutsApi } from './payouts'
export {
  salonsApi,
  salonMastersApi,
  salonServicesApi,
  salonCalendarApi,
  salonResourcesApi,
  type SalonMasterSchedulePayload,
  type SalonMasterServicePayload,
  type SalonServiceData,
  type SalonMasterData,
  type SalonCalendarColumn,
  type SalonCalendarData,
} from './salons'
export type { SalonResourceDto, SalonResourceKind } from '@/types/api'
export { notificationsApi, pushApi } from './notifications'
export {
  cardsApi,
  promoCodesApi,
  giftCardsApi,
  packagesApi,
  devicesApi,
} from './payments'
export {
  ticketsApi,
  favoritesApi,
  viewerContextApi,
  waitlistApi,
  bookingIntentsApi,
  crmApi,
  salonCrmApi,
  chatApi,
  quickRepliesApi,
  intakeApi,
  retentionApi,
} from './misc'
export { taxApi, type TaxReserve, type UpdateTaxSettings } from './tax'
export {
  contentApi,
  type ContentVariant,
  type GeneratedContent,
  type GenerateContentRequest,
} from './content'
export { demandApi, type DemandCell, type DemandHeatmap } from './demand'
export {
  referralsApi,
  type MyReferral,
  type ReferralReward,
  type ClaimReferralResult,
  type ReferralStatus,
} from './referrals'
export {
  masterCredentialsApi,
  type CreateMasterCredential,
  type UpdateMasterCredential,
} from './credentials'
