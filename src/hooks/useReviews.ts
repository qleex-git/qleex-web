import { useQuery } from '@tanstack/react-query'
import { reviewsApi } from '@/lib/api'

export function useMasterReviews(masterId: string) {
  return useQuery({
    queryKey: ['reviews', masterId],
    queryFn: () => reviewsApi.getForMaster(masterId).then((r) => r.data.data ?? []),
    enabled: !!masterId,
  })
}
