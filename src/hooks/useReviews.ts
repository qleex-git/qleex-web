import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { reviewsApi } from '@/lib/api'
import { toast } from 'sonner'

export function useMasterReviews(masterId: string) {
  return useQuery({
    queryKey: ['reviews', masterId],
    queryFn: () => reviewsApi.getForMaster(masterId).then((r) => {
      const payload = r.data.data as unknown
      // API returns paginated { reviews: Review[], page, ... } — extract the array
      if (Array.isArray(payload)) return payload
      if (payload && typeof payload === 'object' && 'reviews' in payload && Array.isArray((payload as { reviews: unknown[] }).reviews)) {
        return (payload as { reviews: unknown[] }).reviews
      }
      return []
    }),
    enabled: !!masterId,
  })
}

export function useMyReviews(params?: { page?: number; size?: number }) {
  return useQuery({
    queryKey: ['reviews', 'me', params],
    queryFn: () => reviewsApi.getMyReviews(params).then((r) => r.data.data ?? []),
  })
}

/** Platform-wide public testimonial showcase for the marketing /reviews page (gated by `enabled`). */
export function useReviewShowcase(enabled = true) {
  return useQuery({
    queryKey: ['reviews', 'showcase'],
    queryFn: () => reviewsApi.getShowcase().then((r) => r.data.data),
    enabled,
    staleTime: 10 * 60 * 1000,
  })
}

/** Aggregated rating stats (avg / 1-5 distribution / reply-rate) for the master's own dashboard header. */
export function useReviewSummary(masterId: string | undefined) {
  return useQuery({
    queryKey: ['reviews', 'summary', masterId],
    queryFn: () => reviewsApi.getSummary(masterId!).then((r) => r.data.data),
    enabled: !!masterId,
    staleTime: 5 * 60 * 1000,
  })
}

export function useReplyToReview() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ reviewId, text }: { reviewId: string; text: string }) =>
      reviewsApi.replyToReview(reviewId, { text }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reviews'] })
      toast.success('Ответ отправлен')
    },
    onError: () => toast.error('Не удалось отправить ответ'),
  })
}
