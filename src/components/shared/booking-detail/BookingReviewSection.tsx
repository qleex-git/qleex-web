'use client'

import { Star } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Booking } from '@/types/api'

interface BookingReviewSectionProps {
  booking: Booking
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function BookingReviewSection({ booking }: BookingReviewSectionProps) {
  const review = booking.review
  if (!review) return null

  return (
    <div data-testid="booking-review-section" className="rounded-xl bg-surface-tinted px-3 py-3 space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-text-muted">Ваш отзыв</p>
        <p className="text-[10px] text-text-muted">{formatDate(review.createdAt)}</p>
      </div>

      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((s) => (
          <Star
            key={s}
            size={14}
            className={cn(
              s <= review.rating ? 'text-amber-400 fill-amber-400' : 'text-text-muted/30',
            )}
          />
        ))}
      </div>

      {review.text && (
        <p data-testid="review-text" className="text-sm">{review.text}</p>
      )}

      {review.masterReply && (
        <div data-testid="review-master-reply" className="rounded-lg bg-surface-base px-3 py-2 border">
          <p className="text-[10px] font-medium text-text-muted mb-1">Ответ мастера</p>
          <p className="text-sm">{review.masterReply}</p>
        </div>
      )}
    </div>
  )
}
