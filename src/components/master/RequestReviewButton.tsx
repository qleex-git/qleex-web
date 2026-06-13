'use client'

import { useMutation } from '@tanstack/react-query'
import { Star } from 'lucide-react'
import { reviewsApi } from '@/lib/api/reviews'
import { handleMutationError } from '@/lib/handle-mutation-error'
import { track } from '@/lib/analytics'
import { toast } from 'sonner'

/**
 * "Запросить отзыв" — master-initiated review prompt for a completed booking. Fires the same
 * Telegram "how was your visit?" nudge the scheduler sends automatically (reuses the backend
 * dispatch + idempotency). Only shown for COMPLETED bookings that don't yet have a review.
 * Reviews drive catalog ranking → the highest-leverage growth action for a master.
 */
export function RequestReviewButton({ bookingId, status, hasReview, compact }: {
  bookingId: string
  status?: string
  hasReview?: boolean
  /** Inline, auto-width variant for list rows (the default is a full-width block). */
  compact?: boolean
}) {
  const requestReview = useMutation({
    mutationFn: () => reviewsApi.requestReview(bookingId).then((r) => r.data.data),
    onSuccess: (res) => {
      toast.success(res?.message ?? 'Запрос на отзыв отправлен')
      // No bookingId in analytics — a booking UUID is pseudonymous personal-data context (152-ФЗ).
      track('review_request_sent', { result: res?.status })
    },
    onError: (err) => handleMutationError(err),
  })

  if (status !== 'COMPLETED' || hasReview) return null

  return (
    <button
      type="button"
      onClick={() => requestReview.mutate()}
      disabled={requestReview.isPending}
      className={
        compact
          ? 'inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/5 px-3 py-1.5 text-[12px] font-medium text-primary transition-colors hover:bg-primary/10 disabled:opacity-50'
          : 'flex w-full items-center justify-center gap-2 rounded-xl border border-primary/30 bg-primary/5 py-2.5 text-[13px] font-medium text-primary transition-colors hover:bg-primary/10 disabled:opacity-50'
      }
    >
      <Star size={compact ? 13 : 15} />
      {requestReview.isPending ? 'Отправляем…' : compact ? 'Запросить' : 'Запросить отзыв'}
    </button>
  )
}
