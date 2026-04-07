'use client'

import { ChevronRight } from 'lucide-react'

/* ── Types ────────────────────────────────────────────────────────── */

interface Review {
  id: string
  rating: number
  text?: string
  clientName: string
  createdAt: string
  masterReply?: { text: string; createdAt: string }
}

interface ReviewsSectionProps {
  readonly averageRating?: number
  readonly reviewCount: number
  readonly reviews: Review[]
  readonly onShowAll?: () => void
}

/* ── Date formatter ───────────────────────────────────────────────── */

function formatReviewDate(iso: string): string {
  return new Date(iso).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function pluralReviews(n: number): string {
  if (n === 1) return 'отзыв'
  if (n >= 2 && n <= 4) return 'отзыва'
  return 'отзывов'
}

/* ── Component ────────────────────────────────────────────────────── */

export function ReviewsSection({ averageRating, reviewCount, reviews, onShowAll }: ReviewsSectionProps) {
  return (
    <section className="py-6 sm:py-8">
      <h2 className="font-display text-[20px] font-semibold text-foreground sm:text-[22px]">
        Отзывы
      </h2>

      {/* Rating summary — the brass plaque */}
      {averageRating != null && reviewCount > 0 && (
        <div className="mt-5 flex items-center gap-5 rounded-2xl border border-border-rest bg-white p-5">
          {/* Big number */}
          <span className="font-display text-[42px] font-bold leading-none text-foreground">
            {averageRating.toFixed(1)}
          </span>

          <div>
            {/* Gold stars */}
            <div className="flex items-center gap-0.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <svg key={i} width="18" height="18" viewBox="0 0 14 14" className="shrink-0">
                  <path
                    d="M7 1.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6L7 9.7l-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L7 1.5z"
                    fill={i < Math.round(averageRating) ? 'var(--raw-gold)' : 'var(--raw-violet-muted)'}
                  />
                </svg>
              ))}
            </div>
            <p className="mt-1 text-[13px] text-text-muted">
              {reviewCount} {pluralReviews(reviewCount)}
            </p>
          </div>
        </div>
      )}

      {/* Review cards — the guest book entries */}
      {reviews.length > 0 ? (
        <div className="mt-4 space-y-3">
          {reviews.map((review) => (
            <div key={review.id} className="rounded-2xl border border-border-rest bg-white p-5">
              {/* Header — name, date, stars */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[14px] font-medium text-foreground">{review.clientName}</p>
                  <p className="mt-0.5 text-[12px] text-text-muted">{formatReviewDate(review.createdAt)}</p>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <svg key={i} width="13" height="13" viewBox="0 0 14 14" className="shrink-0">
                      <path
                        d="M7 1.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6L7 9.7l-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L7 1.5z"
                        fill={i < review.rating ? 'var(--raw-gold)' : 'var(--raw-violet-muted)'}
                      />
                    </svg>
                  ))}
                </div>
              </div>

              {/* Review text */}
              {review.text && (
                <p className="mt-3 text-[14px] leading-relaxed text-text-deep">
                  {review.text}
                </p>
              )}

              {/* Master reply — a handwritten note tucked inside */}
              {review.masterReply && (
                <div className="mt-3 rounded-xl bg-surface-tinted p-4">
                  <p className="mb-1 text-[11px] font-medium text-text-muted">
                    Ответ мастера · {formatReviewDate(review.masterReply.createdAt)}
                  </p>
                  <p className="text-[13px] leading-relaxed text-text-deep">
                    {review.masterReply.text}
                  </p>
                </div>
              )}
            </div>
          ))}

          {/* Show all button */}
          {onShowAll && reviewCount > reviews.length && (
            <button
              onClick={onShowAll}
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-border-interactive py-3.5 text-[14px] font-medium text-primary transition-colors hover:border-border-focus hover:bg-surface-tinted"
            >
              Все отзывы ({reviewCount})
              <ChevronRight size={16} />
            </button>
          )}
        </div>
      ) : (
        <p className="mt-6 text-center text-[14px] text-text-muted">
          Пока нет отзывов
        </p>
      )}
    </section>
  )
}
