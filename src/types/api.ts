/**
 * Этот файл — удобные алиасы поверх авто-сгенерированных типов.
 *
 * Типы генерируются командой:  npm run gen:api
 * Источник: http://localhost:8080/v3/api-docs  (Spring Boot + springdoc-openapi)
 *
 * После генерации src/types/api-generated.ts появится автоматически.
 * До первой генерации — временные ручные типы ниже.
 */

// ─── Временные типы (заменятся сгенерированными) ────────────────────────────

export interface TokenResponse {
  accessToken: string
  refreshToken: string
  newUser?: boolean
}

export interface User {
  id: string
  phone?: string
  email?: string
  name?: string
  role: 'CLIENT' | 'MASTER' | 'ADMIN' | 'SUPPORT'
  status: 'ACTIVE' | 'SUSPENDED' | 'BANNED'
  telegramChatId?: number
  createdAt: string
}

export type MasterSort = 'DEFAULT' | 'RATING' | 'POPULAR' | 'NEWEST'

export interface MasterProfileSummary {
  id: string
  displayName: string
  bio?: string
  city: string
  avatarUrl?: string
  services: MasterService[]
  cancellationWindowHours: number
  averageRating?: number
  reviewCount: number
  premium?: boolean
  featured?: boolean
  salonId?: string
  salonName?: string
}

export interface Salon {
  id: string
  name: string
  logoUrl?: string
  primaryColor: string
  masterCount: number
  createdAt: string
}

export type SubscriptionPlan = 'FREE' | 'PREMIUM'
export type SubscriptionStatus = 'ACTIVE' | 'CANCELLED' | 'EXPIRED'

export interface Subscription {
  id: string
  plan: SubscriptionPlan
  status: SubscriptionStatus
  startsAt: string
  endsAt?: string
}

export interface MasterProfile extends MasterProfileSummary {
  userId: string
  active: boolean
  timezone: string
  schedule: MasterSchedule[]
  portfolio: PortfolioPhoto[]
  createdAt: string
}

export interface Review {
  id: string
  clientId: string
  clientName?: string
  rating: number
  text?: string
  createdAt: string
}

export interface MasterService {
  id: string
  title: string
  description?: string
  price: number
  durationMinutes: number
  active: boolean
}

export interface MasterSchedule {
  dayOfWeek: string
  startTime: string
  endTime: string
}

export interface PortfolioPhoto {
  id: string
  url: string
  thumbnailUrl?: string | null
  mediumUrl?: string | null
  sortOrder?: number
  moderationStatus?: 'APPROVED' | 'REJECTED'
}

export interface PresignedUrlResponse {
  uploadUrl: string
  publicUrl: string
  key: string
}

export interface SlotDto {
  startsAt: string
  endsAt: string
}

export type PaymentStatus = 'PENDING' | 'AUTHORIZED' | 'CAPTURED' | 'REFUNDED' | 'FAILED'

export interface Booking {
  id: string
  masterId: string
  masterName: string
  clientId: string
  serviceId: string
  serviceTitle: string
  startsAt: string
  endsAt: string
  status: 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW'
  cancelledBy?: 'CLIENT' | 'MASTER'
  cancelReason?: string
  lateCancellation?: boolean
  paymentStatus?: PaymentStatus
  note?: string
  createdAt: string
}

export interface TelegramLoginIntentResponse {
  sessionToken: string
  deepLink: string
  expiresInSeconds: number
}

export interface Earnings {
  totalKopecks: number
  total: number
  platformFeeKopecks: number
  platformFee: number
  payoutKopecks: number
  payout: number
  bookingsCount: number
}

export interface ApiResponse<T> {
  success: boolean
  data?: T
  message?: string
  error?: string
  errorCode?: string
}
