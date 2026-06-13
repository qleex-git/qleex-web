import { api } from './helpers'
import type { ApiResponse, Review } from '@/types/api'

export const reviewsApi = {
  create: (bookingId: string, data: { rating: number; text?: string; photoStorageKeys?: string[] }) =>
    api.post<ApiResponse<Review>>(`/app/bookings/${bookingId}/review`, data),

  getForMaster: (masterId: string) =>
    api.get<ApiResponse<Review[]>>(`/public/masters/${masterId}/reviews`),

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
