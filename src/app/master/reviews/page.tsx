'use client'

import { Star } from 'lucide-react'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useMyReviews } from '@/hooks/useReviews'
import { MasterReviewCard } from '@/components/master/MasterReviewCard'
import { PullToRefreshWrapper } from '@/components/shared/PullToRefreshWrapper'
import { PageHeader } from '@/components/layout/PageHeader'

export default function MasterReviewsPage() {
  const isReady = useRequireAuth()
  const { data: reviews, isLoading, refetch } = useMyReviews()

  if (!isReady) return null

  return (
    <PullToRefreshWrapper onRefresh={async () => { await refetch() }} page="master_reviews">
      {/* Loading */}
      {isLoading && (
        <div className="space-y-3">
          <div className="h-7 w-32 rounded-lg motion-shimmer" />
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-32 w-full rounded-2xl motion-shimmer" />
          ))}
        </div>
      )}

      {/* Empty */}
      {!isLoading && (!reviews || reviews.length === 0) && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-surface-tinted">
            <Star size={28} className="text-primary" />
          </div>
          <p className="font-display text-lg font-semibold text-foreground">Пока нет отзывов</p>
          <p className="mt-2 text-[14px] text-muted-foreground">
            Отзывы появятся после завершённых записей
          </p>
        </div>
      )}

      {/* Content */}
      {!isLoading && reviews && reviews.length > 0 && (
        <div className="space-y-5">
          <PageHeader title="Отзывы" description="Ответы публикуются под отзывами и видны клиентам" />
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
