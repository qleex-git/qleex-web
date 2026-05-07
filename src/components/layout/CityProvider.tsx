'use client'

import { useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import { FALLBACK_CITIES, findFallbackCity, useCityStore } from '@/stores/city'

interface CityProviderProps {
  /**
   * City id resolved during SSR — comes from either the persisted
   * `qleex_city_id` cookie or the `x-detected-city-id` header set by
   * middleware geo-bootstrap. May be null if neither was present (cold
   * visit on dev / non-client subdomain) — in that case the store keeps
   * its baked-in DEFAULT_CITY (Moscow).
   */
  initialCityId: string | null
  /**
   * `qleex_city_clarified` cookie value at SSR. When `'TRUE'` the user
   * explicitly confirmed the city in a prior session — even if the local
   * Zustand persist payload is missing (browser cache cleared) we should
   * mark the store as `isInferred=false` so the soft banner stays hidden.
   */
  initialClarified?: 'NOT_SET' | 'TRUE' | 'FALSE' | null
}

/**
 * Bootstraps the Zustand `useCityStore` with the SSR-resolved city, plus
 * URL-override resolution for `?city=<slug>` deep-links.
 *
 * The store is instantiated with DEFAULT_CITY (Moscow) so SSR rendering
 * is deterministic. On first mount this provider seeds the store from
 * `initialCityId`, but ONLY if the user hasn't made an explicit pick yet
 * (`isInferred === true` in the store) — that guard lives inside
 * `setInitialCity`.
 *
 * Why a client component for a "set-once" effect: Zustand's persist
 * middleware needs to hydrate from localStorage *before* we overwrite
 * with the SSR-supplied value, otherwise we'd clobber an explicit user
 * choice from a previous session. `useEffect` runs after rehydration,
 * so the order is correct.
 *
 * URL override (`?city=spb` or `?city=moscow`): if the query param matches
 * a known city by id OR slug, we treat it as an EXPLICIT pick (calls
 * `setCity`, not `setInitialCity`) so the cookie+localStorage record the
 * user's intent. Cross-city deep-linking + sharing thus auto-persists.
 */
export function CityProvider({ initialCityId, initialClarified }: CityProviderProps) {
  const setInitialCity = useCityStore((s) => s.setInitialCity)
  const setCity = useCityStore((s) => s.setCity)
  const searchParams = useSearchParams()

  useEffect(() => {
    if (!initialCityId) return
    const city = findFallbackCity(initialCityId)
    setInitialCity(city, initialClarified === 'TRUE')
  }, [initialCityId, initialClarified, setInitialCity])

  useEffect(() => {
    const cityParam = searchParams?.get('city')?.toLowerCase().trim()
    if (!cityParam) return
    const matched = FALLBACK_CITIES.find(
      (c) => c.id === cityParam || c.slug === cityParam,
    )
    if (matched) {
      // Explicit user-supplied URL = explicit pick. Persists cookie + LS.
      setCity(matched)
    }
  }, [searchParams, setCity])

  return null
}
