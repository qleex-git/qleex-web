import { StarRating } from '@/components/shared/StarRating'
import { ReviewPhotoStrip } from '@/components/shared/ReviewPhotoStrip'
import { formatDateLong } from '@/lib/format'
import type { Review } from '@/types/api'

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
          {formatDateLong(review.createdAt)}
        </span>
      </div>
      {review.text && (
        <p className="text-sm text-text-deep leading-relaxed">{review.text}</p>
      )}
      {review.photos && review.photos.length > 0 && (
        <ReviewPhotoStrip photos={review.photos} />
      )}
      {review.masterReply && (
        <div className="rounded-xl bg-surface-tinted p-4">
          <p className="text-xs text-text-muted mb-1.5">Ответ мастера</p>
          <p className="text-sm text-text-deep leading-relaxed">{review.masterReply}</p>
          {review.masterReplyAt && (
            <p className="text-[10px] text-text-muted mt-2">{formatDateLong(review.masterReplyAt)}</p>
          )}
        </div>
      )}
    </div>
  )
}
