import { useQuery, useQueryClient } from '@tanstack/react-query'
import { bookingsApi } from '@/lib/api'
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
 * Compute week range [Monday 00:00, next Monday 00:00) as UTC ISO strings.
 * Uses the selected date to find the Monday, then creates full-day boundaries.
 */
function getWeekRangeISO(date: Date): { from: string; to: string } {
  const monday = startOfWeek(date, { weekStartsOn: 1, locale: ru })
  monday.setUTCHours(0, 0, 0, 0)
  const nextMonday = addDays(monday, 7)
  nextMonday.setUTCHours(0, 0, 0, 0)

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
export function useCalendarBookings(selectedDate: Date, enabled = true) {
  const weekKey = getWeekKey(selectedDate)
  const { from, to } = getWeekRangeISO(selectedDate)

  return useQuery({
    queryKey: [...CALENDAR_KEY, weekKey],
    queryFn: () => bookingsApi.calendarList(from, to).then((r) => r.data.data ?? []),
    staleTime: 5 * 60_000,     // 5 min — calendar data changes infrequently
    gcTime: 30 * 60_000,       // 30 min — keep adjacent weeks cached
    refetchOnWindowFocus: true,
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
