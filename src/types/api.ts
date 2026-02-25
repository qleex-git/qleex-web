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

export interface MasterProfileSummary {
  id: string
  displayName: string
  bio?: string
  city: string
  avatarUrl?: string
  services: MasterService[]
}

export interface MasterProfile extends MasterProfileSummary {
  userId: string
  active: boolean
  schedule: MasterSchedule[]
  portfolio: PortfolioPhoto[]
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
  sortOrder?: number
}

export interface SlotDto {
  startsAt: string
  endsAt: string
}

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
  note?: string
  createdAt: string
}

export interface ApiResponse<T> {
  success: boolean
  data?: T
  message?: string
  error?: string
}

export interface AdminUser {
  id: string
  role: 'CLIENT' | 'MASTER' | 'ADMIN' | 'SUPPORT'
  status: 'ACTIVE' | 'SUSPENDED' | 'BANNED'
  telegramChatId?: number
  createdAt: string
  identifiers: Array<{ provider: string; value: string; verified: boolean }>
}

export interface Stats {
  totalUsers: number
  totalMasters: number
  totalBookings: number
  pendingBookings: number
}

export interface AuditEvent {
  id: string
  actorId?: string
  action: string
  entityType?: string
  entityId?: string
  metadata?: string
  ipAddress?: string
  createdAt: string
}
