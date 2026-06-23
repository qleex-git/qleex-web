import { api } from './helpers'
import type { ApiResponse } from '@/types/api'

/**
 * Tier 2 #2 «AI-контент-студия». Generates post captions (write-only — no calendar/money). Endpoints
 * 404 while the backend `app.content.enabled` is off. `text` carries a `{link}` token the UI replaces
 * with the master's booking URL (toClient(bookingPath)); `bookingPath` is null when no vanity slug.
 */
export type ContentPlatform = 'VK' | 'TELEGRAM' | 'AVITO'
export type ContentTone = 'FRIENDLY' | 'PROFESSIONAL' | 'SALES'

export interface ContentVariant {
  label: string
  text: string
}

export interface GeneratedContent {
  variants: ContentVariant[]
  bookingPath: string | null
  provider: string
}

export interface GenerateContentRequest {
  platform: ContentPlatform
  serviceId?: string
  tone?: ContentTone
}

export const contentApi = {
  generate: (data: GenerateContentRequest) =>
    api.post<ApiResponse<GeneratedContent>>('/app/masters/me/content/generate', data),
}
