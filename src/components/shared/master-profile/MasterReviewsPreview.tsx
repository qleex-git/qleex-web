import { ReviewCard } from '@/components/shared/ReviewCard'
import { ChevronRight } from 'lucide-react'
import type { Review } from '@/types/api'

interface MasterReviewsPreviewProps {
  reviews: Review[]
  totalCount: number
  onShowAll: () => void
}

export function MasterReviewsPreview({ reviews, totalCount, onShowAll }: MasterReviewsPreviewProps) {
  if (reviews.length === 0) {
    return <p className="text-center text-text-muted py-6">Пока нет отзывов</p>
  }

  return (
    <div className="pb-4 space-y-3">
      {reviews.map((r) => <ReviewCard key={r.id} review={r} />)}
      {totalCount > 3 && (
        <button
          type="button"
          className="flex items-center justify-center gap-1 w-full py-3 text-primary font-medium transition-colors hover:text-primary/80"
          onClick={onShowAll}
        >
          Показать все ({totalCount})
          <ChevronRight size={16} />
        </button>
      )}
    </div>
  )
}
