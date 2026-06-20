import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { bookingsApi } from '@/lib/api'
import { applyPendingPatches } from '@/hooks/useBookingLock'
import { startOfWeek, addDays } from 'date-fns'
import { ru } from 'date-fns/locale'

export const CALENDAR_KEY = ['calendarBookings'] as const

/**
 * Get Monday 00:00:00 of the week containing `date` as a canonical key string.
 * Uses date-fns startOfWeek (weekStartsOn: 1 = Monday).
 * The key is a plain date string (YYYY-MM-DD) — timezone-safe for caching.
 */
function getWeekKey(date: Date): string {
  const monday = startOfWeek(date, { weekStartsOn: 1, locale: ru })
  return monday.toISOString().slice(0, 10)
}

/**
 * Compute week range [Monday 00:00 local, next Monday 00:00 local) as ISO strings.
 *
 * F120: do NOT call `setUTCHours` after `startOfWeek` — `startOfWeek` returns a
 * Date pinned to local-midnight Monday, and `setUTCHours(0,…)` then shifts the
 * value by the caller's UTC offset. For a master in `Europe/Yekaterinburg`
 * (UTC+5) the previous code emitted `monday` corresponding to 05:00 local
 * instead of 00:00, so bookings around midnight were attributed to the wrong
 * week. The backend expects ISO strings denoting local-midnight boundaries;
 * `toISOString()` will encode them in UTC, which is what the wire format wants.
 */
function getWeekRangeISO(date: Date): { from: string; to: string } {
  const monday = startOfWeek(date, { weekStartsOn: 1, locale: ru })
  const nextMonday = addDays(monday, 7)
  return {
    from: monday.toISOString(),
    to: nextMonday.toISOString(),
  }
}

/**
 * Fetch bookings for a full week (Mon-Sun) with week-scoped caching.
 * Navigation within the same week = instant (cache hit).
 * Cross-week = new fetch, old week stays in gcTime cache.
 */
export function useCalendarBookings(selectedDate: Date, enabled = true, keepPrevious = true) {
  const weekKey = getWeekKey(selectedDate)
  const { from, to } = getWeekRangeISO(selectedDate)

  return useQuery({
    queryKey: [...CALENDAR_KEY, weekKey],
    queryFn: () => bookingsApi.calendarList(from, to).then((r) => r.data.data ?? []),
    // Re-merge any in-flight optimistic patch (e.g. a reschedule) on every read,
    // so a window-focus background refetch can't wipe the optimistic move before
    // the mutation settles. No-op when nothing is pending.
    select: applyPendingPatches,
    staleTime: 5 * 60_000,     // 5 min — calendar data changes infrequently
    gcTime: 30 * 60_000,       // 30 min — keep adjacent weeks cached
    refetchOnWindowFocus: true,
    // Live refresh so a new client booking surfaces on the open calendar without a
    // manual reload (B5). refetchIntervalInBackground defaults to false → the poll
    // pauses while the tab is hidden/unfocused (no wasted calls in the background).
    refetchInterval: 60_000,
    // Cross-week nav keeps the previous week on screen instead of flashing the
    // full-page spinner — Batch 1 anti-flash. Views filter bookings to each
    // column's absolute date range, so stale weeks are filtered out (never
    // mis-positioned). Disabled (keepPrevious=false) for the secondary
    // cross-boundary helper query to avoid retaining stale data while disabled.
    placeholderData: keepPrevious ? keepPreviousData : undefined,
    enabled,
  })
}

/**
 * Helper: invalidate all calendar queries after booking mutations.
 */
export function useInvalidateCalendar() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: CALENDAR_KEY })
}

export { getWeekKey, getWeekRangeISO }
