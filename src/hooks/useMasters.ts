import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import type { MasterProfile } from '@/types/api'

export function useMastersList(city?: string, q?: string, sort?: string) {
  return useQuery({
    queryKey: ['masters', city, q, sort],
    queryFn: () => mastersApi.list(city, undefined, q, sort).then((r) => r.data.data ?? []),
    placeholderData: keepPreviousData,
  })
}

export function useMaster(id: string) {
  return useQuery({
    queryKey: ['master', id],
    queryFn: () => mastersApi.getById(id).then((r) => r.data.data!),
    enabled: !!id,
  })
}

export function useMasterBySlug(slug: string, initialData?: MasterProfile) {
  return useQuery({
    queryKey: ['master', 'slug', slug],
    queryFn: () => mastersApi.getBySlug(slug).then((r) => r.data.data!),
    enabled: !!slug,
    initialData,
    staleTime: 30_000,
  })
}

export function useMasterSlots(masterId: string, date: string, serviceId: string) {
  return useQuery({
    queryKey: ['slots', masterId, date, serviceId],
    queryFn: () => mastersApi.getSlots(masterId, date, serviceId).then((r) => r.data.data ?? []),
    enabled: !!masterId && !!date && !!serviceId,
  })
}
