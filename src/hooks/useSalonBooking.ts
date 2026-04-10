import { useQuery } from '@tanstack/react-query'
import { salonsApi } from '@/lib/api'

export function useSalonCatalog(salonId: string) {
  return useQuery({
    queryKey: ['salon', salonId, 'catalog'],
    queryFn: () => salonsApi.getPublicServices(salonId).then(r => r.data.data),
    enabled: !!salonId,
  })
}

export function useSalonServiceMasters(salonId: string, serviceId: string | null) {
  return useQuery({
    queryKey: ['salon', salonId, 'service-masters', serviceId],
    queryFn: () => salonsApi.getPublicServiceMasters(salonId, serviceId!).then(r => r.data.data),
    enabled: !!salonId && !!serviceId,
  })
}

export function useSalonAnySlots(salonId: string, date: string | null, serviceId: string | null, sort?: string) {
  return useQuery({
    queryKey: ['salon', salonId, 'any-slots', date, serviceId, sort],
    queryFn: () => salonsApi.getPublicAnySlots(salonId, date!, serviceId!, sort).then(r => r.data.data),
    enabled: !!salonId && !!date && !!serviceId,
  })
}
