import { useQuery } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'

export function useFeeStatus() {
  return useQuery({
    queryKey: ['master', 'fee-status'],
    queryFn: () => mastersApi.getMyFeeStatus().then(r => r.data.data),
    // Promo state changes at most once per day; cache an hour to avoid hammering
    // the endpoint from the dashboard + earnings card on the same render.
    staleTime: 60 * 60 * 1000,
  })
}
