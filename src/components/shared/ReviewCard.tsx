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
      {review.text && (
        <p className="text-sm text-muted-foreground leading-relaxed">{review.text}</p>
      )}
    </div>
  )
}
