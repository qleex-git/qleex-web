import { Button } from '@/components/ui/button'
import { ReviewCard } from '@/components/shared/ReviewCard'
import type { Review } from '@/types/api'

interface MasterReviewsPreviewProps {
  reviews: Review[]
  totalCount: number
  onShowAll: () => void
}

export function MasterReviewsPreview({ reviews, totalCount, onShowAll }: MasterReviewsPreviewProps) {
  if (reviews.length === 0) {
    return <p className="text-center text-muted-foreground py-6">Пока нет отзывов</p>
  }

  return (
    <div className="pb-4 space-y-2">
      {reviews.map((r) => <ReviewCard key={r.id} review={r} />)}
      {totalCount > 3 && (
        <Button
          variant="outline"
          className="w-full rounded-xl"
          onClick={onShowAll}
        >
          Все отзывы ({totalCount})
        </Button>
      )}
    </div>
  )
}
