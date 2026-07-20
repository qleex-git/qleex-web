'use client'

import Link from 'next/link'
import { GradientText } from '@/components/shared/GradientText'
import { useReviewShowcase } from '@/hooks/useReviews'
import { isPublicReviewsEnabled } from '@/lib/features'
import type { ShowcaseReview } from '@/lib/api'

/* ── Real testimonial showcase ───────────────────────────────────────────
   Default-OFF behind NEXT_PUBLIC_PUBLIC_REVIEWS_ENABLED: until flipped, the page shows only hero + CTA
   (NO fabricated testimonials/stats). When ON, it pulls real, moderated (APPROVED-only), name-masked
   reviews + real aggregate stats from GET /public/reviews/showcase. */

function Stars({ count }: { count: number }) {
  return (
    <div className="flex gap-0.5">
      {Array.from({ length: 5 }, (_, i) => (
        <svg
          key={i}
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill={i < count ? 'currentColor' : 'none'}
          stroke="currentColor"
          strokeWidth="1.5"
          className={i < count ? 'text-accent' : 'text-border-rest'}
        >
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      ))}
    </div>
  )
}

function ReviewCard({ review }: { review: ShowcaseReview }) {
  const date = new Date(review.createdAt).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })
  return (
    <div className="break-inside-avoid rounded-2xl border border-border-rest bg-card p-6 transition-all hover:shadow-[0_4px_24px_rgba(var(--raw-violet-rgb),0.08)]">
      <Stars count={review.rating} />
      <p className="mt-3 text-sm leading-relaxed text-foreground">&laquo;{review.text}&raquo;</p>
      {review.photos.length > 0 && (
        <div className="mt-3 flex gap-2">
          {review.photos.slice(0, 3).map((p) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={p.id} src={p.photoUrl} alt="" loading="lazy" className="h-16 w-16 rounded-lg object-cover" />
          ))}
        </div>
      )}
      <div className="mt-4 flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">{review.clientName}</p>
          <p className="text-xs text-text-muted">
            {review.serviceName} —{' '}
            {review.masterSlug ? (
              <Link href={`/m/${review.masterSlug}`} className="hover:text-primary">{review.masterName}</Link>
            ) : (
              review.masterName
            )}
          </p>
        </div>
        <span className="shrink-0 text-xs text-text-muted">{date}</span>
      </div>
    </div>
  )
}

/* ── Page ────────────────────────────────────────────────────────────── */

export function ReviewsPage() {
  const enabled = isPublicReviewsEnabled()
  const { data: showcase } = useReviewShowcase(enabled)
  const stats = showcase?.stats
  const reviews = showcase?.reviews ?? []
  const hasStats = enabled && !!stats && stats.totalReviews > 0
  const hasReviews = enabled && reviews.length > 0

  const statCards = hasStats
    ? [
        { value: stats!.averageRating != null ? stats!.averageRating.toFixed(1) : '—', label: 'Средняя оценка' },
        { value: String(stats!.totalReviews), label: 'Отзывов' },
        { value: String(stats!.mastersCount), label: 'Мастеров' },
      ]
    : []

  return (
    <div className="relative min-h-dvh text-foreground">
      {/* Full-page background */}
      <div className="pointer-events-none fixed inset-0 -z-20" style={{ background: [
        'radial-gradient(ellipse 120% 80% at 20% 0%, rgba(var(--raw-violet-rgb), 0.10) 0%, transparent 60%)',
        'radial-gradient(ellipse 100% 70% at 80% 0%, rgba(var(--raw-gold-rgb), 0.06) 0%, transparent 50%)',
        'radial-gradient(ellipse 140% 60% at 50% 0%, rgba(var(--raw-violet-glow-rgb), 0.10) 0%, transparent 50%)',
        'radial-gradient(ellipse 80% 50% at 70% 100%, rgba(var(--raw-violet-rgb), 0.04) 0%, transparent 50%)',
        'linear-gradient(180deg, var(--wash-1) 0%, var(--wash-2) 15%, var(--wash-3) 30%, var(--q-surface-base) 55%, var(--q-surface-base) 100%)',
      ].join(', ') }} />
      <div className="pointer-events-none fixed -left-32 -top-32 -z-10 h-96 w-96 rounded-full opacity-20 blur-3xl" style={{ background: 'radial-gradient(circle, var(--raw-violet) 0%, transparent 70%)' }} />
      <div className="pointer-events-none fixed -right-24 top-16 -z-10 h-80 w-80 rounded-full opacity-15 blur-3xl" style={{ background: 'radial-gradient(circle, var(--raw-gold) 0%, transparent 70%)' }} />

      {/* Hero */}
      <section className="relative overflow-hidden pb-12 pt-24 sm:pb-16 sm:pt-32">
        <div className="mx-auto max-w-5xl px-5 text-center sm:px-8">
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
            Отзывы наших{' '}
            <GradientText>клиентов</GradientText>
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-base text-text-secondary sm:text-lg">
            Реальные истории людей, которые нашли своего мастера на Qleex.
          </p>
        </div>
      </section>

      {/* Mini-proof stats — real aggregate numbers (only when there's review volume) */}
      {hasStats && (
        <section className="mx-auto max-w-5xl px-5 pb-12 sm:px-8">
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            {statCards.map((s) => (
              <div key={s.label} className="rounded-2xl border border-white/60 bg-white/75 p-5 text-center shadow-sm backdrop-blur-sm">
                <div className="text-2xl font-bold text-primary sm:text-3xl">{s.value}</div>
                <div className="mt-1 text-xs text-text-secondary sm:text-sm">{s.label}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Reviews grid — real, moderated testimonials */}
      {hasReviews && (
        <>
          <section className="mx-auto max-w-5xl px-5 pb-4 sm:px-8">
            <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
              Избранные отзывы клиентов
            </p>
          </section>
          <section className="mx-auto max-w-5xl px-5 pb-16 sm:px-8">
            <div className="columns-1 gap-4 space-y-4 sm:columns-2">
              {reviews.map((review) => <ReviewCard key={review.id} review={review} />)}
            </div>
          </section>
        </>
      )}

      {/* CTA */}
      <section className="mx-auto max-w-5xl px-5 pb-20 pt-4 sm:px-8">
        <div className="relative overflow-hidden rounded-2xl border border-border-rest bg-card p-8 text-center sm:p-10">
          <div className="pointer-events-none absolute inset-0 opacity-40" style={{ background: 'radial-gradient(ellipse 80% 80% at 50% 100%, rgba(var(--raw-violet-rgb), 0.06) 0%, transparent 70%)' }} />
          <div className="relative">
            <h2 className="font-display text-xl font-bold sm:text-2xl">Найдите своего мастера</h2>
            <p className="mt-2 text-sm text-text-secondary sm:text-base">
              Тысячи проверенных мастеров рядом с вами — запись за 30 секунд.
            </p>
            <div className="mt-7 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
              <Link
                href="/masters"
                className="inline-flex h-12 items-center rounded-full bg-primary px-8 text-sm font-semibold text-white shadow-[0_4px_24px_rgba(var(--raw-violet-rgb),0.35)] transition-all hover:bg-primary/90 hover:shadow-[0_6px_32px_rgba(var(--raw-violet-rgb),0.45)]"
              >
                Найти мастера
              </Link>
              <Link
                href="/bookings"
                className="inline-flex h-12 items-center rounded-full border border-border-interactive bg-card px-8 text-sm font-semibold text-primary transition-colors hover:bg-surface-tinted"
              >
                Мои записи
              </Link>
          </div>
          </div>
        </div>
      </section>
    </div>
  )
}
