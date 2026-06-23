'use client'

import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Star, ImageIcon, MessageSquare } from 'lucide-react'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useMyReviews, useReviewSummary } from '@/hooks/useReviews'
import { mastersApi } from '@/lib/api'
import type { ReviewSummary } from '@/lib/api'
import { MasterReviewCard } from '@/components/master/MasterReviewCard'
import { PullToRefreshWrapper } from '@/components/shared/PullToRefreshWrapper'
import { PageHeader } from '@/components/layout/PageHeader'
import { cn } from '@/lib/utils'

type ReviewFilter = 'all' | 'photos' | 'unanswered'

export default function MasterReviewsPage() {
  const isReady = useRequireAuth()
  const { data: reviews, isLoading, refetch } = useMyReviews()
  const { data: profile } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
    staleTime: 30_000,
  })
  const { data: summary } = useReviewSummary(profile?.id)
  const [filter, setFilter] = useState<ReviewFilter>('all')

  const photoCount = useMemo(() => (reviews ?? []).filter((r) => r.photos.length > 0).length, [reviews])
  const unansweredCount = useMemo(() => (reviews ?? []).filter((r) => !r.masterReply).length, [reviews])
  const shownReviews = useMemo(() => {
    const all = reviews ?? []
    if (filter === 'photos') return all.filter((r) => r.photos.length > 0)
    if (filter === 'unanswered') return all.filter((r) => !r.masterReply)
    return all
  }, [reviews, filter])

  if (!isReady) return null

  return (
    <PullToRefreshWrapper onRefresh={async () => { await refetch() }} page="master_reviews">
      {isLoading && (
        <div className="space-y-3">
          <div className="h-7 w-32 rounded-lg motion-shimmer" />
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-32 w-full rounded-2xl motion-shimmer" />)}
        </div>
      )}

      {!isLoading && (!reviews || reviews.length === 0) && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-surface-tinted">
            <Star size={28} className="text-primary" />
          </div>
          <p className="font-display text-lg font-semibold text-foreground">Пока нет отзывов</p>
          <p className="mt-2 text-[14px] text-muted-foreground">Отзывы появятся после завершённых записей</p>
        </div>
      )}

      {!isLoading && reviews && reviews.length > 0 && (
        <div className="space-y-5">
          <PageHeader title="Отзывы" description="Ответы публикуются под отзывами и видны клиентам" />

          {summary && summary.totalCount > 0 && <ReviewSummaryHeader summary={summary} />}

          <div className="flex flex-wrap gap-2" role="group" aria-label="Фильтр отзывов">
            <FilterChip active={filter === 'all'} onClick={() => setFilter('all')}>Все ({reviews.length})</FilterChip>
            {(photoCount > 0 || filter === 'photos') && (
              <FilterChip active={filter === 'photos'} onClick={() => setFilter('photos')}>
                <ImageIcon size={13} aria-hidden /> С фото ({photoCount})
              </FilterChip>
            )}
            {(unansweredCount > 0 || filter === 'unanswered') && (
              <FilterChip active={filter === 'unanswered'} onClick={() => setFilter('unanswered')}>
                <MessageSquare size={13} aria-hidden /> Без ответа ({unansweredCount})
              </FilterChip>
            )}
          </div>

          {shownReviews.length === 0 ? (
            <p className="py-8 text-center text-[14px] text-muted-foreground">Нет отзывов в этом фильтре</p>
          ) : (
            <div className="space-y-3">
              {shownReviews.map((review) => <MasterReviewCard key={review.id} review={review} />)}
            </div>
          )}
        </div>
      )}
    </PullToRefreshWrapper>
  )
}

function ReviewSummaryHeader({ summary }: { summary: ReviewSummary }) {
  const avg = summary.averageRating
  return (
    <div data-testid="master-reviews-summary" className="rounded-2xl border border-border-rest bg-white p-4 sm:p-5">
      <div className="flex items-center gap-5">
        <div className="shrink-0 text-center">
          <p className="font-display text-[34px] font-bold leading-none text-foreground">{avg != null ? avg.toFixed(1) : '—'}</p>
          <div className="mt-1.5 flex justify-center gap-0.5">
            {[1, 2, 3, 4, 5].map((s) => (
              <Star key={s} size={12} className={cn('shrink-0', s <= Math.round(avg ?? 0) ? 'fill-amber-400 text-amber-400' : 'text-border-rest')} />
            ))}
          </div>
          <p className="mt-1 text-[12px] text-muted-foreground">{summary.totalCount} отз.</p>
        </div>
        <div className="flex-1 space-y-1">
          {[5, 4, 3, 2, 1].map((star) => {
            const c = summary.distribution.find((d) => d.rating === star)?.count ?? 0
            const pct = summary.totalCount > 0 ? Math.round((c * 100) / summary.totalCount) : 0
            return (
              <div key={star} className="flex items-center gap-2 text-[11px]">
                <span className="w-2 text-right text-muted-foreground">{star}</span>
                <Star size={9} className="shrink-0 fill-amber-400 text-amber-400" />
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-tinted">
                  <div className="h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} />
                </div>
                <span className="w-6 text-right tabular-nums text-muted-foreground">{c}</span>
              </div>
            )
          })}
        </div>
      </div>
      {summary.replyRate != null && (
        <p className="mt-3 border-t border-border-rest pt-2.5 text-[12px] text-foreground/60">
          Вы ответили на {Math.round(summary.replyRate * 100)}% отзывов
        </p>
      )}
    </div>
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
        active ? 'bg-primary text-white' : 'bg-surface-tinted text-muted-foreground hover:bg-border-rest/40',
      )}
    >
      {children}
    </button>
  )
}
