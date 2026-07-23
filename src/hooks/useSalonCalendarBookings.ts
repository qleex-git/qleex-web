import { useQuery, useQueryClient, useMutation, keepPreviousData } from '@tanstack/react-query'
import { salonCalendarApi } from '@/lib/api'
import { getWeekKey, getWeekRangeISO, CALENDAR_KEY } from './useCalendarBookings'
import { toast } from 'sonner'

export const SALON_CALENDAR_KEY = ['salonCalendar'] as const

export function useSalonCalendarBookings(selectedDate: Date, enabled = true) {
  const weekKey = getWeekKey(selectedDate)
  const { from, to } = getWeekRangeISO(selectedDate)

  return useQuery({
    queryKey: [...SALON_CALENDAR_KEY, weekKey],
    queryFn: () => salonCalendarApi.getCalendar(from, to).then((r) => r.data.data ?? { columns: [], totalBookings: 0, unassignedCount: 0 }),
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: true,
    // Cross-week nav keeps the previous week on screen instead of a spinner flash.
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useInvalidateSalonCalendar() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: SALON_CALENDAR_KEY })
    qc.invalidateQueries({ queryKey: CALENDAR_KEY })
  }
}

export function useAssignSalonMaster() {
  const invalidate = useInvalidateSalonCalendar()

  return useMutation({
    mutationFn: ({ bookingId, salonMasterId }: { bookingId: string; salonMasterId: string | null }) =>
      salonCalendarApi.assignMaster(bookingId, salonMasterId),
    onSuccess: (_data, variables) => {
      toast.success(variables.salonMasterId ? 'Мастер назначен' : 'Запись перемещена в нераспределённые')
      invalidate()
    },
    onError: () => {
      toast.error('Не удалось назначить мастера')
    },
  })
}

/**
 * Assign / reassign / clear the salon resource (room or equipment) of a booking.
 * `null` clears it. Surfaces the backend's 409 «Ресурс занят в это время» as its
 * own toast so the owner sees why a drop/assign was rejected.
 */
export function useSetBookingResource() {
  const invalidate = useInvalidateSalonCalendar()

  return useMutation({
    mutationFn: ({ bookingId, salonResourceId }: { bookingId: string; salonResourceId: string | null }) =>
      salonCalendarApi.setBookingResource(bookingId, salonResourceId),
    onSuccess: (_data, variables) => {
      toast.success(variables.salonResourceId ? 'Ресурс назначен' : 'Ресурс снят с записи')
      invalidate()
    },
    onError: (err: unknown) => {
      // Surface the server's actual 409 reason so «Ресурс неактивен» (dropping onto an
      // inactive resource that still shows because it holds a booking today) isn't
      // mislabelled as «занят». Falls back to the busy message / generic.
      const resp =
        typeof err === 'object' && err !== null && 'response' in err
          ? (err as { response?: { status?: number; data?: { message?: string } } }).response
          : undefined
      toast.error(
        resp?.status === 409
          ? (resp.data?.message ?? 'Ресурс занят в это время')
          : 'Не удалось назначить ресурс',
      )
    },
  })
}
