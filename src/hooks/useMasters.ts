import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import type { MasterProfile, ServiceCategory } from '@/types/api'

export type ListingType = 'all' | 'master' | 'salon'

export interface MasterFilters {
  city?: string
  q?: string
  sort?: string
  category?: ServiceCategory
  priceMin?: number
  priceMax?: number
  minRating?: number
  availableToday?: boolean
  latitude?: number
  longitude?: number
  radiusKm?: number
  listingType?: ListingType
}

export function normalizeFilters(f: MasterFilters): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  if (f.city) result.city = f.city
  if (f.q) result.q = f.q
  if (f.sort && f.sort !== 'DEFAULT') result.sort = f.sort
  if (f.category) result.category = f.category
  if (f.priceMin != null) result.priceMin = f.priceMin
  if (f.priceMax != null) result.priceMax = f.priceMax
  if (f.minRating != null) result.minRating = f.minRating
  if (f.availableToday) result.availableToday = true
  if (f.latitude != null) result.latitude = f.latitude
  if (f.longitude != null) result.longitude = f.longitude
  if (f.radiusKm != null) result.radiusKm = f.radiusKm
  return result
}

export function useMastersList(filters: MasterFilters) {
  const normalized = normalizeFilters(filters)
  const listingType = filters.listingType ?? 'all'
  return useQuery({
    queryKey: ['masters', normalized, listingType],
    queryFn: () => mastersApi.list(filters).then((r) => r.data.data ?? []),
    select: (data) => {
      if (listingType === 'salon') return data.filter(m => !!(m as any).salonId)
      if (listingType === 'master') return data.filter(m => !(m as any).salonId)
      return data
    },
    placeholderData: keepPreviousData,
  })
}

export function useMaster(id: string, initialData?: MasterProfile) {
  return useQuery({
    queryKey: ['master', id],
    queryFn: () => mastersApi.getById(id).then((r) => r.data.data!),
    enabled: !!id,
    initialData,
    staleTime: initialData ? 30_000 : 0,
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

export function useMasterSlots(masterId: string, date: string, serviceId: string, variantId?: string) {
  return useQuery({
    queryKey: ['slots', masterId, date, serviceId, variantId],
    queryFn: () => mastersApi.getSlots(masterId, date, serviceId, variantId).then((r) => r.data.data ?? []),
    enabled: !!masterId && !!date && !!serviceId,
  })
}

export function useNextSlot(masterId: string, serviceId?: string) {
  return useQuery({
    queryKey: ['next-slot', masterId, serviceId],
    queryFn: () => mastersApi.getNextSlot(masterId, serviceId).then((r) => r.data.data ?? null),
    enabled: !!masterId,
    staleTime: 2 * 60_000,
  })
}
