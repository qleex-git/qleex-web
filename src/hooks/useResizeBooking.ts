'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { toast } from 'sonner'
import { bookingsApi } from '@/lib/api'
import { BOOKINGS_KEY } from '@/hooks/useBookings'
import { CALENDAR_KEY } from '@/hooks/useCalendarBookings'
import { hapticSuccess } from '@/lib/haptics'

/**
 * In-grid resize (T0.7): an immediate `/move` with a new `durationMinutes` (start unchanged).
 *
 * Deliberately NOT routed through {@link useDeferredMove}: a resize is a less-frequent,
 * more-deliberate gesture than a drag-move, so the 5s undo + keepalive-beacon machinery is
 * unnecessary complexity here — a direct commit + invalidate keeps the delicate deferred-move
 * path untouched. The server is the overlap authority (gist 409 → revert toast).
 */
export function useResizeBooking() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (args: { bookingId: string; startsAt: string; durationMinutes: number; notifyClient?: boolean }) =>
      bookingsApi.move(args.bookingId, {
        startsAt: args.startsAt,
        moveId: crypto.randomUUID(),
        durationMinutes: args.durationMinutes,
        notifyClient: args.notifyClient ?? false,
      }),
    onSuccess: () => {
      hapticSuccess()
      qc.invalidateQueries({ queryKey: BOOKINGS_KEY })
      qc.invalidateQueries({ queryKey: CALENDAR_KEY })
    },
    onError: (err) => {
      toast.error(
        axios.isAxiosError(err) && err.response?.status === 409
          ? 'Это время занято — длительность не изменена'
          : 'Не удалось изменить длительность',
      )
    },
  })
}
