import { Star } from 'lucide-react'
import type { LandingSummary } from '@/lib/api/landing-summary'

/**
 * Compact social-proof strip under the hero.
 *
 * Source: the nationwide `GET /api/v1/public/landings/summary`, fetched on the SERVER
 * in `app/page.tsx` and handed down as a prop. Two consequences worth keeping:
 *  - zero client requests on the busiest page, and the figures are in the first HTML;
 *  - no coupling to a feature flag. The previous version read the reviews showcase and
 *    was gated on `isPublicReviewsEnabled()`; when that flag went dark on 2026-07-21 the
 *    strip silently stopped rendering while still looking "done". A prop cannot rot that way.
 *
 * Nothing here is hardcoded. The booking figure is a real aggregate too, as of the
 * `completedBookingCount` field on the same endpoint — a 90-day rolling count of
 * COMPLETED appointments, which the backend suppresses to `null` when the scope is
 * too thin to publish anonymously.
 *
 * Thresholds, not just non-zero checks: `/reviews` was hidden by product decision because
 * the review volume was not yet convincing. Publishing that same thin number on the home
 * page would contradict that decision — «3 отзыва» is anti-social-proof. Each chip must
 * clear its own floor; whatever does not, disappears. If nothing clears, so does the strip.
 */
export const SOCIAL_PROOF_MIN_MASTERS = 10
export const SOCIAL_PROOF_MIN_REVIEWS = 20

/**
 * Floor for the completed-visit chip.
 *
 * The figure is a 90-day window (see `completedBookingCount`), so it has to be read
 * as a RATE, not a total — and that is what sets the number. 100 visits per 90 days is
 * roughly one a day: the smallest figure that still reads «здесь записываются» rather
 * than «здесь кто-то однажды записался». Anything materially below that sits next to
 * «120 мастеров» and quietly says the masters have nothing to do, which is worse than
 * showing no counter at all.
 *
 * Higher than the review floor on purpose: a visit is far cheaper to accumulate than a
 * review, so equal floors would not mean equal confidence.
 */
export const SOCIAL_PROOF_MIN_BOOKINGS = 100

/** RU plural agreement (1 отзыв / 2 отзыва / 5 отзывов), incl. the 11-14 exception. */
function pluralRu(n: number, one: string, few: string, many: string): string {
  const mod100 = Math.abs(n) % 100
  if (mod100 >= 11 && mod100 <= 14) return many
  const mod10 = mod100 % 10
  if (mod10 === 1) return one
  if (mod10 >= 2 && mod10 <= 4) return few
  return many
}

const CHIP = 'inline-flex items-center rounded-full bg-card px-3 py-1.5 shadow-sm'

export function SocialProofSection({ summary }: { summary: LandingSummary | null }) {
  if (!summary) return null

  const showMasters = summary.masterCount >= SOCIAL_PROOF_MIN_MASTERS
  const showReviews = summary.reviewCount >= SOCIAL_PROOF_MIN_REVIEWS
  // A rating is only as trustworthy as the volume under it — it rides the review floor
  // rather than carrying one of its own.
  const showRating = showReviews && summary.avgRating != null
  // `null` = the backend declined to disclose (scope too thin to anonymise). It has to
  // behave exactly like "below the floor": no chip, no placeholder, no «—».
  const bookings = summary.completedBookingCount
  const showBookings = bookings != null && bookings >= SOCIAL_PROOF_MIN_BOOKINGS

  if (!showMasters && !showReviews && !showBookings) return null

  return (
    <section className="px-5 pb-2 pt-1 sm:px-8" aria-label="Qleex в цифрах">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-3 gap-y-2 text-sm text-text-secondary">
        {showRating && (
          <span
            data-testid="social-proof-rating"
            className={`${CHIP} gap-1.5`}
            style={{ border: '1px solid var(--q-border-rest)' }}
          >
            <Star size={14} aria-hidden="true" className="fill-current text-accent" />
            <span className="font-semibold text-foreground">{summary.avgRating!.toFixed(1)}</span>
            <span className="text-xs text-text-muted">средняя оценка</span>
          </span>
        )}

        {showReviews && (
          <span data-testid="social-proof-reviews" className={CHIP} style={{ border: '1px solid var(--q-border-rest)' }}>
            {summary.reviewCount}&nbsp;{pluralRu(summary.reviewCount, 'отзыв', 'отзыва', 'отзывов')}
          </span>
        )}

        {showBookings && (
          <span
            data-testid="social-proof-bookings"
            className={`${CHIP} gap-1.5`}
            style={{ border: '1px solid var(--q-border-rest)' }}
          >
            <span className="font-semibold text-foreground">
              {bookings}&nbsp;{pluralRu(bookings, 'запись', 'записи', 'записей')}
            </span>
            {/* The window is half the claim: without it the number reads as all-time. */}
            <span className="text-xs text-text-muted">за 3 месяца</span>
          </span>
        )}

        {showMasters && (
          <span data-testid="social-proof-masters" className={CHIP} style={{ border: '1px solid var(--q-border-rest)' }}>
            {summary.masterCount}&nbsp;{pluralRu(summary.masterCount, 'мастер', 'мастера', 'мастеров')}
          </span>
        )}
      </div>
    </section>
  )
}
