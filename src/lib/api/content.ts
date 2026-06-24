import { api } from './helpers'
import type { ApiResponse } from '@/types/api'

/**
 * «Контент-студия». Generates post captions (write-only — no calendar/money). Endpoints 404 while the
 * backend `app.content.enabled` is off. Each variant is a ready-to-post caption in a distinct STYLE
 * (warm / formal / promo / personal / terse) — platform-agnostic, the same text pastes into VK /
 * Telegram / Instagram alike. `text` carries a `{link}` token the UI replaces with the master's booking
 * URL (toClient(bookingPath)); `bookingPath` is null when no vanity slug.
 */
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
  /** Optional — when set (and owned by this master) captions mention the service + price. */
  serviceId?: string
}

export const contentApi = {
  generate: (data: GenerateContentRequest) =>
    api.post<ApiResponse<GeneratedContent>>('/app/masters/me/content/generate', data),
}
