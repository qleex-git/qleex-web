import { useQuery } from '@tanstack/react-query'
import { bookingsApi } from '@/lib/api'

export function useRescheduleSuggestions(bookingId: string | null) {
  return useQuery({
    queryKey: ['reschedule-suggestions', bookingId],
    queryFn: () => bookingsApi.getRescheduleSuggestions(bookingId!).then((r) => r.data.data ?? []),
    enabled: !!bookingId,
  })
}
