export interface SalonData {
  readonly name: string
  readonly rating: number
  readonly reviews: number
  readonly category: string
  readonly city: string
  readonly gradient: string
}

export interface FaqItem {
  readonly q: string
  readonly a: string
}

export interface StepData {
  readonly number: string
  readonly title: string
  readonly desc: string
}

import type { ServiceCategory } from '@/types/api'

/**
 * A saved catalog search. Every field MUST map onto a query param the catalog
 * actually parses (`parseFiltersFromParams` in `useCatalogFilters`) — a
 * collection is a deep link, not a decoration. Geo params (latitude/longitude/
 * radiusKm) are deliberately absent: they need a per-visitor origin, which is
 * NearbySection's job, not a static collection's.
 */
export interface CollectionFilter {
  readonly category?: ServiceCategory
  readonly q?: string
  readonly sort?: 'DEFAULT' | 'RATING' | 'POPULAR' | 'NEWEST' | 'DISTANCE'
  /** `?minRating=` — minimum average rating. */
  readonly minRating?: number
  /** `?priceMax=` — price ceiling in ₽ (the catalog's own unit). */
  readonly priceMax?: number
  /** `?availableToday=true` — has a free slot today. */
  readonly availableToday?: boolean
}

export interface CollectionData {
  /** Stable, copy-independent key — React key, test id and analytics label. */
  readonly id: string
  readonly title: string
  readonly desc: string
  readonly filter: CollectionFilter
  readonly gradient: string
}
