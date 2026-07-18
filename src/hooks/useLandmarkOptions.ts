'use client'
import { useQuery } from '@tanstack/react-query'
import { landmarksApi } from '@/lib/api'
import type { LandmarkOption, LandmarkType } from '@/lib/api'

export type { LandmarkOption, LandmarkType }

/**
 * Distinct metro/district names for the catalog filter. Landmark data is
 * Moscow-only today and essentially static, so it caches for 24h. Returns `[]`
 * on error so callers can safely gate rendering on a non-empty list without a
 * try/catch — an empty list means "no landmark data for this type/city", which
 * is exactly what should hide the control.
 */
export function useLandmarkOptions(type: LandmarkType) {
  return useQuery({
    queryKey: ['landmarks', type],
    queryFn: () =>
      landmarksApi
        .options(type)
        .then((r) => r.data.data ?? [])
        .catch((): LandmarkOption[] => []),
    staleTime: 24 * 60 * 60 * 1000, // 24h — landmarks are static
  })
}
