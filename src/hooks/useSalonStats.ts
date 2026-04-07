import { useQuery } from '@tanstack/react-query'
import { salonsApi } from '@/lib/api'

export function useSalonStats(from: string, to: string) {
  return useQuery({
    queryKey: ['salon', 'stats', from, to],
    queryFn: () => salonsApi.getStats(from, to).then(r => r.data.data),
    staleTime: 60_000,
  })
}
