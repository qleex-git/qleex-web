'use client'

import { Activity, Heart, CalendarCheck, Zap } from 'lucide-react'
import { formatResponseBucket } from '@/lib/format'

/**
 * T6-1 — Social Proof Nudge. Picks ONE highest-priority signal from the
 * data we already have in `MasterProfileSummaryDto` and renders a small
 * chip. Booking.com-style: urgency / popularity / recency cue without
 * crossing into manipulation. Conservative thresholds avoid chip-spam
 * (every master would get one) which would dilute the signal.
 *
 * Priority order (return first matching):
 *   1. Recent activity (lastActiveAt < 30 min) — "Активен <X> мин назад"
 *      / "Онлайн" if < 5 min. Highest-conversion signal: master is at
 *      their phone right now, the booking will likely confirm fast.
 *   2. Demand (bookingsLast30d >= 5) — "N записей за месяц". Strong, honest
 *      proof of real completed visits in the trailing 30 days.
 *   3. Popularity (favoritesCount >= 10) — "В избранном у N человек".
 *      Social-proof; threshold ≥10 because below that the number reads
 *      thin ("3 favorites" undersells).
 *   4. Responsiveness (avgResponseMinutes <= 60) — "Отвечает быстро".
 *      Lowest priority — a soft reassurance when nothing stronger qualifies.
 *
 * Returns `null` when no signal qualifies — caller renders nothing.
 *
 * Pure UI from already-fetched DTO fields — no network calls.
 */
interface Props {
  lastActiveAt?: string
  favoritesCount: number
  bookingsLast30d?: number
  avgResponseMinutes?: number
  /** Chat-reply responsiveness (preferred over confirm-latency avgResponseMinutes when present). */
  chatResponseMinutes?: number
  now?: Date
}

export function SocialProofChip({ lastActiveAt, favoritesCount, bookingsLast30d, avgResponseMinutes, chatResponseMinutes, now }: Props) {
  // `now` injected for deterministic tests. Default to runtime clock —
  // intentionally NOT memoised: this component re-renders on every parent
  // render anyway (cheap), and Date.now() drift across renders is sub-ms.
  const reference = now ?? new Date()

  if (lastActiveAt) {
    const diffMs = reference.getTime() - new Date(lastActiveAt).getTime()
    const diffMin = Math.floor(diffMs / 60_000)
    if (diffMin >= 0 && diffMin < ACTIVITY_FRESHNESS_MIN) {
      const label = diffMin < ONLINE_THRESHOLD_MIN ? 'Онлайн' : `Был активен ${diffMin} мин назад`
      return (
        <span
          data-testid="social-proof-active"
          className="inline-flex items-center gap-1 rounded-full bg-state-success/10 px-2 py-0.5 text-[11px] font-medium text-state-success"
        >
          <Activity size={11} className="shrink-0" />
          {label}
        </span>
      )
    }
  }

  if (bookingsLast30d != null && bookingsLast30d >= DEMAND_THRESHOLD) {
    return (
      <span
        data-testid="social-proof-demand"
        className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary"
      >
        <CalendarCheck size={11} className="shrink-0" />
        {bookingsLast30d} {pluralRecords(bookingsLast30d)} за месяц
      </span>
    )
  }

  if (favoritesCount >= POPULARITY_THRESHOLD) {
    return (
      <span
        data-testid="social-proof-popular"
        className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary"
      >
        <Heart size={11} className="shrink-0" />
        В избранном у {favoritesCount}{pluralPeople(favoritesCount)}
      </span>
    )
  }

  // Prefer the chat-reply signal (behaviour-driven) over confirm-latency. Concrete bucketed
  // phrasing reads as a real promise ("обычно отвечает в течение часа") vs a vague "быстро".
  const responseMin = chatResponseMinutes ?? avgResponseMinutes
  if (responseMin != null && responseMin > 0 && responseMin <= FAST_RESPONSE_MAX_MIN) {
    return (
      <span
        data-testid="social-proof-fast"
        className="inline-flex items-center gap-1 rounded-full bg-state-success/10 px-2 py-0.5 text-[11px] font-medium text-state-success"
      >
        <Zap size={11} className="shrink-0" />
        Обычно отвечает {formatResponseBucket(responseMin)}
      </span>
    )
  }

  return null
}

// Activity chip windows. 30 min is a deliberate trade-off — short enough
// that "active" reads as "right now" (not "this morning"), long enough
// that ~30% of cards qualify during business hours rather than 5%.
const ONLINE_THRESHOLD_MIN = 5
const ACTIVITY_FRESHNESS_MIN = 30

// Demand threshold — ≥5 completed visits in 30d reads as "in demand" without
// over-claiming. Below that the number undersells.
const DEMAND_THRESHOLD = 5

// Popularity threshold — 10 favorites reads as a meaningful crowd; below
// that the chip undersells ("в избранном у 3 человек" looks low-signal).
const POPULARITY_THRESHOLD = 10

// Responsiveness — average confirm time ≤ 1h reads as "fast". Soft, lowest-priority.
const FAST_RESPONSE_MAX_MIN = 60

// Russian plural for "запись": 1 запись, 2-4 записи, 5+ записей.
function pluralRecords(n: number): string {
  const lastTwo = n % 100
  const last = n % 10
  if (lastTwo >= 11 && lastTwo <= 14) return 'записей'
  if (last === 1) return 'запись'
  if (last >= 2 && last <= 4) return 'записи'
  return 'записей'
}

// Russian plural for "человек" (irregular: gen.pl. is identical to nom.sg.):
//   1, 21, 31, ... (last=1, except 11)     → "1 человек"
//   2-4, 22-24, ... (last=2/3/4, except 12-14) → "2 человека"
//   0, 5-20, 25-30, ...                    → "5 человек"
function pluralPeople(n: number): string {
  const lastTwo = n % 100
  const last = n % 10
  if (lastTwo >= 11 && lastTwo <= 14) return ' человек'
  if (last === 1) return ' человек'
  if (last >= 2 && last <= 4) return ' человека'
  return ' человек'
}
