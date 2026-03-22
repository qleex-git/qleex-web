import { useQuery } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'

export function useAnyMasterSlots(category: string | null, date: string | null, city?: string) {
  return useQuery({
    queryKey: ['any-master-slots', category, date, city],
    queryFn: () => mastersApi.getAnyMasterSlots(category!, date!, city).then(r => r.data.data),
    enabled: !!category && !!date,
  })
}
