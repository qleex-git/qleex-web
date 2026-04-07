import { StarRating } from '@/components/shared/StarRating'
import type { Review } from '@/types/api'

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export function ReviewCard({ review }: { review: Review }) {
  return (
    <div className="rounded-2xl border border-rest bg-white p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <StarRating value={review.rating} size="sm" readonly />
          {review.clientName && (
            <span className="font-medium text-foreground truncate">{review.clientName}</span>
          )}
        </div>
        <span className="text-xs text-text-muted shrink-0">
          {formatDate(review.createdAt)}
        </span>
      </div>
      {review.text && (
        <p className="text-sm text-text-deep leading-relaxed">{review.text}</p>
      )}
      {review.masterReply && (
        <div className="rounded-xl bg-surface-tinted p-4">
          <p className="text-xs text-text-muted mb-1.5">Ответ мастера</p>
          <p className="text-sm text-text-deep leading-relaxed">{review.masterReply}</p>
          {review.masterReplyAt && (
            <p className="text-[10px] text-text-muted mt-2">{formatDate(review.masterReplyAt)}</p>
          )}
        </div>
      )}
    </div>
  )
}
