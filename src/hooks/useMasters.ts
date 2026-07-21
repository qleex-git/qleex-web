import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import type { MasterCatalogPage, MasterProfile, MasterProfileSummary, ServiceCategory } from '@/types/api'

export type ListingType = 'all' | 'master' | 'salon'

export interface MasterFilters {
  city?: string
  q?: string
  sort?: string
  category?: ServiceCategory
  specialization?: string
  priceMin?: number
  priceMax?: number
  minRating?: number
  availableToday?: boolean
  latitude?: number
  longitude?: number
  radiusKm?: number
  /** Named metro station (exact, case-insensitive). Moscow-only data today. XOR with {@link district}. */
  metro?: string
  /** Named city district (exact, case-insensitive). Moscow-only data today. XOR with {@link metro}. */
  district?: string
  listingType?: ListingType
  /** Slot-accurate availability filter (YYYY-MM-DD). Activates the availability catalog. */
  availableDate?: string
  /** Time-of-day windows: subset of "morning" | "afternoon" | "evening". */
  timesOfDay?: string[]
  /** Явный opt-in ярусной (авито-стиль) выдачи — только диплинки чипов главной. */
  tiered?: boolean
}

export function normalizeFilters(f: MasterFilters): Record<string, unknown> {
  // NOTE: availableDate / timesOfDay are intentionally omitted — they belong to
  // the availability endpoint only, and useMastersAvailability adds them to its
  // own query key explicitly. Do NOT call useMastersList with those set.
  const result: Record<string, unknown> = {}
  if (f.city) result.city = f.city
  if (f.q) result.q = f.q
  if (f.sort && f.sort !== 'DEFAULT') result.sort = f.sort
  if (f.category) result.category = f.category
  if (f.specialization) result.specialization = f.specialization
  if (f.priceMin != null) result.priceMin = f.priceMin
  if (f.priceMax != null) result.priceMax = f.priceMax
  if (f.minRating != null) result.minRating = f.minRating
  if (f.availableToday) result.availableToday = true
  if (f.latitude != null) result.latitude = f.latitude
  if (f.longitude != null) result.longitude = f.longitude
  if (f.radiusKm != null) result.radiusKm = f.radiusKm
  if (f.metro) result.metro = f.metro
  if (f.district) result.district = f.district
  if (f.tiered) result.tiered = true
  return result
}

export function useMastersList(
  filters: MasterFilters,
  options?: {
    enabled?: boolean
    /**
     * Список, уже полученный сервером под ЭТОТ ЖЕ ключ (SSR посадочных и
     * `/masters`). Кладётся в кэш синхронно — в отличие от `setQueryData` в
     * эффекте, работает и на сервере, поэтому карточки попадают в первичный
     * HTML. Передавать ТОЛЬКО когда ключ совпадает с серверным запросом —
     * см. `resolveSsrSeed`, который это и проверяет.
     */
    initialData?: MasterProfileSummary[]
  },
) {
  const normalized = normalizeFilters(filters)
  const listingType = filters.listingType ?? 'all'
  return useQuery({
    queryKey: ['masters', normalized, listingType],
    queryFn: () => mastersApi.list(filters).then((r) => r.data.data ?? []),
    initialData: options?.initialData,
    select: (data) => {
      if (listingType === 'salon') return data.filter(m => m.salonId != null)
      if (listingType === 'master') return data.filter(m => m.salonId == null)
      return data
    },
    enabled: options?.enabled ?? true,
    placeholderData: keepPreviousData,
  })
}

const EMPTY_PAGE: MasterCatalogPage = { items: [], total: 0, page: 0, size: 0, truncated: false, degraded: false }

/**
 * Slot-accurate availability catalog. Enabled only when `filters.availableDate`
 * is set; otherwise the query is disabled (callers fall back to
 * {@link useMastersList}). Returns the full {@link MasterCatalogPage} so the UI
 * can render slot chips, the truncated count, the degraded banner, and the
 * "next available date" escape hatch.
 */
export function useMastersAvailability(filters: MasterFilters, page: number, size: number) {
  const enabled = !!filters.availableDate
  const normalized = normalizeFilters(filters)
  return useQuery({
    queryKey: ['masters-availability', normalized, filters.availableDate, (filters.timesOfDay ?? []).join(','), page, size],
    queryFn: () =>
      mastersApi.availability({
        availableDate: filters.availableDate!,
        timesOfDay: filters.timesOfDay,
        page,
        size,
        city: filters.city,
        q: filters.q,
        sort: filters.sort,
        category: filters.category,
        specialization: filters.specialization,
        priceMin: filters.priceMin,
        priceMax: filters.priceMax,
        minRating: filters.minRating,
        latitude: filters.latitude,
        longitude: filters.longitude,
        radiusKm: filters.radiusKm,
        metro: filters.metro,
        district: filters.district,
      }).then((r) => r.data.data ?? EMPTY_PAGE),
    enabled,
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

export function useMasterSlots(
  masterId: string,
  date: string,
  serviceId: string,
  variantId?: string,
  additionalServiceIds: string[] = [],
) {
  // Sort so [A,B] and [B,A] hit one cache entry (the set is order-independent
  // for slot duration; the primary serviceId stays separate/first).
  const sortedAdditional = [...additionalServiceIds].sort()
  return useQuery({
    queryKey: ['slots', masterId, date, serviceId, variantId, ...sortedAdditional],
    queryFn: () => mastersApi.getSlots(masterId, date, serviceId, variantId, sortedAdditional).then((r) => r.data.data ?? []),
    enabled: !!masterId && !!date && !!serviceId,
  })
}

export function useNextSlot(masterId: string, serviceId?: string) {
  return useQuery({
    queryKey: ['next-slot', masterId, serviceId],
    queryFn: () => mastersApi.getNextSlot(masterId, serviceId).then((r) => r.data.data ?? null),
    // serviceId is required for a meaningful answer (next slot depends on the service duration);
    // without it the call would return a duration-less slot, so stay idle until both are known.
    enabled: !!masterId && !!serviceId,
    staleTime: 2 * 60_000,
  })
}
