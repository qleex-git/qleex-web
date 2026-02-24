import { useQuery } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'

export function useMastersList(city?: string) {
  return useQuery({
    queryKey: ['masters', city],
    queryFn: () => mastersApi.list(city).then((r) => r.data.data ?? []),
  })
}

export function useMaster(id: string) {
  return useQuery({
    queryKey: ['master', id],
    queryFn: () => mastersApi.getById(id).then((r) => r.data.data!),
    enabled: !!id,
  })
}

export function useMasterSlots(masterId: string, date: string, serviceId: string) {
  return useQuery({
    queryKey: ['slots', masterId, date, serviceId],
    queryFn: () => mastersApi.getSlots(masterId, date, serviceId).then((r) => r.data.data ?? []),
    enabled: !!masterId && !!date && !!serviceId,
  })
}
