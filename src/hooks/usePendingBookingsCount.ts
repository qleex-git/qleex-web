import { useBookings } from '@/hooks/useBookings'

/**
 * Number of bookings awaiting the master's confirmation (status `PENDING`).
 *
 * Derived from the shared `['bookings']` query (`useBookings`) rather than a
 * dedicated endpoint, so it reuses the cache the dashboard / bookings list
 * already populate — no extra network request, and the count stays in lock-step
 * with those surfaces. Returns 0 while the query is loading (`data` undefined).
 *
 * This is the true "нужно подтвердить" signal for the «Записи» nav badge — as
 * opposed to the notifications-unread count, which is a different thing.
 */
export function usePendingBookingsCount(): number {
  const { data: bookings } = useBookings()
  return (bookings ?? []).filter((b) => b.status === 'PENDING').length
}
