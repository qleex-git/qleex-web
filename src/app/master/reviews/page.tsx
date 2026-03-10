'use client'

import { Skeleton } from '@/components/ui/skeleton'
import { Star } from 'lucide-react'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useMyReviews } from '@/hooks/useReviews'
import { MasterReviewCard } from '@/components/master/MasterReviewCard'
import { PullToRefreshWrapper } from '@/components/shared/PullToRefreshWrapper'

export default function MasterReviewsPage() {
  const isReady = useRequireAuth()
  const { data: reviews, isLoading, refetch } = useMyReviews()

  if (!isReady) return null

  return (
    <PullToRefreshWrapper onRefresh={async () => { await refetch() }} page="master_reviews">
      {isLoading && (
        <div className="mx-auto max-w-lg space-y-3 px-4 pt-6">
          <Skeleton className="h-6 w-32" />
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full rounded-2xl" />
          ))}
        </div>
      )}

      {!isLoading && (!reviews || reviews.length === 0) && (
        <div className="flex flex-col items-center justify-center gap-4 px-4 pt-24 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted">
            <Star size={28} className="text-muted-foreground" />
          </div>
          <div>
            <p className="text-sm font-medium">Пока нет отзывов</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Отзывы появятся после завершённых записей
            </p>
          </div>
        </div>
      )}

      {!isLoading && reviews && reviews.length > 0 && (
        <div className="mx-auto max-w-lg px-4 pt-4 pb-6">
          <h1 className="mb-1 text-lg font-semibold">Отзывы</h1>
          <p className="mb-4 text-xs text-muted-foreground">
            Ответы публикуются под отзывами и видны клиентам
          </p>
          <div className="space-y-3">
            {reviews.map((review) => (
              <MasterReviewCard key={review.id} review={review} />
            ))}
          </div>
        </div>
      )}
    </PullToRefreshWrapper>
  )
}
