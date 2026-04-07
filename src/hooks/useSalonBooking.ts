import { useQuery } from '@tanstack/react-query'
import { salonsApi } from '@/lib/api'

export function useSalonCatalog(salonId: string) {
  return useQuery({
    queryKey: ['salon', salonId, 'catalog'],
    queryFn: () => salonsApi.getPublicServices(salonId).then(r => r.data.data),
    enabled: !!salonId,
  })
}

export function useSalonServiceMasters(salonId: string, serviceKey: string | null) {
  return useQuery({
    queryKey: ['salon', salonId, 'service-masters', serviceKey],
    queryFn: () => salonsApi.getPublicServiceMasters(salonId, serviceKey!).then(r => r.data.data),
    enabled: !!salonId && !!serviceKey,
  })
}

export function useSalonAnySlots(salonId: string, date: string | null, serviceKey: string | null, sort?: string) {
  return useQuery({
    queryKey: ['salon', salonId, 'any-slots', date, serviceKey, sort],
    queryFn: () => salonsApi.getPublicAnySlots(salonId, date!, serviceKey!, sort).then(r => r.data.data),
    enabled: !!salonId && !!date && !!serviceKey,
  })
}
