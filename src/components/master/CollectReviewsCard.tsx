'use client'

import { useBookings } from '@/hooks/useBookings'
import { RequestReviewButton } from '@/components/master/RequestReviewButton'

function formatDate(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
}

/**
 * "Соберите отзывы" — completed visits that don't have a review yet, with a one-tap "Запросить".
 * Reviews → catalog ranking → bookings, so this is the master's highest-leverage growth action.
 * Reuses the per-booking RequestReviewButton (same locked backend trigger). Shows the 5 most recent.
 */
export function CollectReviewsCard() {
  // Progressive-enhancement card: on error `bookings` is undefined → renders nothing (same as the
  // empty state). Intentional — the hub stays usable; this is never the only path to request a review.
  const { data: bookings } = useBookings('COMPLETED')
  const unreviewed = (bookings ?? [])
    .filter((b) => !b.hasReview)
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt))
    .slice(0, 5)

  if (unreviewed.length === 0) return null

  return (
    <div className="rounded-2xl border border-border-rest bg-white p-4">
      <p className="text-[14px] font-semibold text-foreground">Соберите отзывы</p>
      <p className="mt-0.5 text-[12px] text-muted-foreground">
        Отзывы поднимают вас в каталоге. Попросите клиентов оценить недавние визиты.
      </p>
      <div className="mt-3 divide-y divide-border-rest">
        {unreviewed.map((b) => (
          <div key={b.id} className="flex items-center justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-foreground">{b.client?.name || 'Клиент'}</p>
              <p className="text-[11px] text-muted-foreground">{formatDate(b.startsAt)}</p>
            </div>
            <RequestReviewButton bookingId={b.id} status={b.status} hasReview={b.hasReview} compact />
          </div>
        ))}
      </div>
    </div>
  )
}
