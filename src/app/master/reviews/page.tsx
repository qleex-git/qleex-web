'use client'

import { useMemo, useState } from 'react'
import { Star, ImageIcon } from 'lucide-react'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useMyReviews } from '@/hooks/useReviews'
import { MasterReviewCard } from '@/components/master/MasterReviewCard'
import { PullToRefreshWrapper } from '@/components/shared/PullToRefreshWrapper'
import { PageHeader } from '@/components/layout/PageHeader'
import { cn } from '@/lib/utils'

export default function MasterReviewsPage() {
  const isReady = useRequireAuth()
  const { data: reviews, isLoading, refetch } = useMyReviews()
  const [onlyWithPhotos, setOnlyWithPhotos] = useState(false)

  const photoCount = useMemo(
    () => (reviews ?? []).filter((r) => r.photos.length > 0).length,
    [reviews],
  )
  const shownReviews = useMemo(
    () => (onlyWithPhotos ? (reviews ?? []).filter((r) => r.photos.length > 0) : (reviews ?? [])),
    [reviews, onlyWithPhotos],
  )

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

          {/* "With photos" filter. Shown once any review has a photo — and kept visible
              while the filter is active even if a refetch drops the count to 0, so the
              user can always toggle back to "Все". */}
          {(photoCount > 0 || onlyWithPhotos) && (
            <div className="flex gap-2" role="group" aria-label="Фильтр отзывов">
              <FilterChip active={!onlyWithPhotos} onClick={() => setOnlyWithPhotos(false)}>
                Все ({reviews.length})
              </FilterChip>
              <FilterChip active={onlyWithPhotos} onClick={() => setOnlyWithPhotos(true)}>
                <ImageIcon size={13} aria-hidden /> С фото ({photoCount})
              </FilterChip>
            </div>
          )}

          {shownReviews.length === 0 ? (
            <p className="py-8 text-center text-[14px] text-muted-foreground">Нет отзывов с фото</p>
          ) : (
            <div className="space-y-3">
              {shownReviews.map((review) => (
                <MasterReviewCard key={review.id} review={review} />
              ))}
            </div>
          )}
        </div>
      )}
    </PullToRefreshWrapper>
  )
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
        active
          ? 'bg-primary text-white'
          : 'bg-surface-tinted text-muted-foreground hover:bg-border-rest/40',
      )}
    >
      {children}
    </button>
  )
}
