import { api } from './helpers'
import type { ApiResponse, Review } from '@/types/api'

/** Aggregated rating stats (APPROVED reviews only) — for the master reviews-dashboard header. */
export interface RatingCount {
  rating: number
  count: number
}
export interface ReviewSummary {
  averageRating: number | null
  totalCount: number
  distribution: RatingCount[]
  /** Fraction in [0, 1] — e.g. 0.4 means 40% of reviews have a reply. Multiply by 100 to display as %. */
  replyRate: number | null
  withTextCount: number
}

/** Platform-wide public testimonial showcase (marketing /reviews page). Names already masked by the BE. */
export interface ShowcaseReview {
  id: string
  clientName: string
  rating: number
  text: string
  serviceName: string
  masterName: string
  masterSlug: string | null
  photos: { id: string; photoUrl: string; sortOrder: number }[]
  createdAt: string
}
export interface ReviewStats {
  averageRating: number | null
  totalReviews: number
  mastersCount: number
}
export interface ReviewShowcase {
  stats: ReviewStats
  reviews: ShowcaseReview[]
}

export const reviewsApi = {
  create: (bookingId: string, data: { rating: number; text?: string; photoStorageKeys?: string[] }) =>
    api.post<ApiResponse<Review>>(`/app/bookings/${bookingId}/review`, data),

  getForMaster: (masterId: string) =>
    api.get<ApiResponse<Review[]>>(`/public/masters/${masterId}/reviews`),

  getSummary: (masterId: string) =>
    api.get<ApiResponse<ReviewSummary>>(`/public/masters/${masterId}/reviews/summary`),

  getShowcase: (limit = 12) =>
    api.get<ApiResponse<ReviewShowcase>>('/public/reviews/showcase', { params: { limit } }),

  replyToReview: (reviewId: string, data: { text: string }) =>
    api.post<ApiResponse<Review>>(`/app/masters/me/reviews/${reviewId}/reply`, data),

  editReply: (reviewId: string, data: { text: string }) =>
    api.put<ApiResponse<Review>>(`/app/masters/me/reviews/${reviewId}/reply`, data),

  getMyReviews: (params?: { page?: number; size?: number }) =>
    api.get<ApiResponse<Review[]>>('/app/masters/me/reviews', { params }),

  // Master-initiated "Запросить отзыв" on a completed booking → fires the Telegram review prompt.
  requestReview: (bookingId: string) =>
    api.post<ApiResponse<{ status: string; message: string }>>(`/app/masters/me/bookings/${bookingId}/review-request`, {}),

  getUploadUrl: (contentType: string) =>
    api.post<ApiResponse<{ uploadUrl: string; storageKey: string }>>('/app/reviews/upload-url', { contentType }),
}
