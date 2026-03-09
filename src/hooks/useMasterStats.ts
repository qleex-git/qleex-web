import { useQuery } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'

export function useMasterStats() {
  return useQuery({
    queryKey: ['master', 'stats'],
    queryFn: () => mastersApi.getMyStats().then(r => r.data.data),
  })
}
