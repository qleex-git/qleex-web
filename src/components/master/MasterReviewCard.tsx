'use client'

import { StarRating } from '@/components/shared/StarRating'
import { ReviewReplyForm } from './ReviewReplyForm'
import type { Review } from '@/types/api'

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export function MasterReviewCard({ review }: { review: Review }) {
  return (
    <div className="rounded-2xl border bg-card p-4 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <StarRating value={review.rating} size="sm" readonly />
          {review.clientName && (
            <span className="text-sm font-medium truncate">{review.clientName}</span>
          )}
        </div>
        <span className="text-xs text-muted-foreground shrink-0">
          {formatDate(review.createdAt)}
        </span>
      </div>
      {review.serviceName && (
        <p className="text-xs text-muted-foreground">{review.serviceName}</p>
      )}
      {review.text && (
        <p className="text-sm text-muted-foreground leading-relaxed">{review.text}</p>
      )}
      {review.masterReply ? (
        <div className="ml-4 mt-2 rounded-xl bg-secondary/50 px-3 py-2 border-l-2 border-primary/30">
          <p className="text-xs font-medium text-primary mb-1">Ваш ответ</p>
          <p className="text-sm text-muted-foreground leading-relaxed">{review.masterReply}</p>
          {review.masterReplyAt && (
            <p className="text-[10px] text-muted-foreground mt-1">{formatDate(review.masterReplyAt)}</p>
          )}
        </div>
      ) : (
        <ReviewReplyForm reviewId={review.id} />
      )}
    </div>
  )
}
