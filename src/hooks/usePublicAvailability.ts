import { useQuery } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'

export function usePublicAvailability(masterId: string, from: string, to: string) {
  return useQuery({
    queryKey: ['availability', masterId, from, to],
    queryFn: () =>
      mastersApi.getPublicAvailability(masterId, from, to).then((r) => r.data.data ?? []),
    enabled: !!masterId && !!from && !!to,
    staleTime: 60_000,
  })
}
