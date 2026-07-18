'use client'

import { useEffect, useRef } from 'react'
import { useSearchParams } from 'next/navigation'
import { FALLBACK_CITIES, findFallbackCity, useCityStore } from '@/stores/city'
import { isGpsCityDetectEnabled } from '@/lib/features'
import { resolveCityFromPoint } from '@/lib/location/detect-city'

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
  const refinedRef = useRef(false)
  const appliedCityParamRef = useRef<string | null>(null)

  useEffect(() => {
    if (!initialCityId) return
    const city = findFallbackCity(initialCityId)
    setInitialCity(city, initialClarified === 'TRUE')
  }, [initialCityId, initialClarified, setInitialCity])

  useEffect(() => {
    const cityParam = searchParams?.get('city')?.toLowerCase().trim()
    if (!cityParam) return
    // Apply a given `?city=` value at most once. Without this, an internal or
    // bookmarked link that merely RETAINS `?city=moscow` across navigations
    // would re-fire `setCity(moscow)` on every route change — durably clobbering
    // a city the user explicitly picked afterwards (and re-flipping clarified).
    if (appliedCityParamRef.current === cityParam) return
    const matched = FALLBACK_CITIES.find(
      (c) => c.id === cityParam || c.slug === cityParam,
    )
    if (matched) {
      appliedCityParamRef.current = cityParam
      // Explicit user-supplied URL = explicit pick. Persists cookie + LS.
      setCity(matched)
    }
  }, [searchParams, setCity])

  // Silent GPS refine (Uber/DoorDash pattern): if the user ALREADY granted
  // geolocation and the city is still an un-confirmed guess, quietly refine it
  // via a high-confidence GPS fix. Never prompts (only acts on 'granted'), runs
  // once, and keeps the city `isInferred` so the soft confirm banner still asks.
  useEffect(() => {
    if (!isGpsCityDetectEnabled() || refinedRef.current) return
    if (initialClarified === 'TRUE') return // already confirmed in a prior session
    // Guard `permissions.query` being a FUNCTION (not just present) — some
    // embedded WebViews (e.g. Telegram on Android) stub it and would throw
    // synchronously, which a promise `.catch` cannot catch.
    if (
      typeof navigator === 'undefined' ||
      typeof navigator.permissions?.query !== 'function' ||
      !navigator.geolocation
    ) {
      return
    }
    // Set the run-once gate SYNCHRONOUSLY (not inside the async .then) so React
    // Strict Mode's double-invoke can't spawn two concurrent GPS lookups.
    refinedRef.current = true
    let cancelled = false
    navigator.permissions
      .query({ name: 'geolocation' as PermissionName })
      .then((status) => {
        if (cancelled || status.state !== 'granted') return
        if (!useCityStore.getState().isInferred) return // user picked explicitly meanwhile
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            if (cancelled) return
            const { city, confidence } = await resolveCityFromPoint(
              { lat: pos.coords.latitude, lng: pos.coords.longitude },
              pos.coords.accuracy,
            )
            // Re-check isInferred AFTER the await — a ?city= URL pick or a manual
            // choice during the GPS round-trip must win. Do NOT remove this guard.
            if (cancelled || !city || confidence !== 'high') return
            if (useCityStore.getState().isInferred) setInitialCity(city, false)
          },
          () => {},
          // 120s max age (vs the active button's 60s): tolerate a slightly stale
          // fix for a background refine, but not a 5-min one that could be a
          // different city after travel.
          { enableHighAccuracy: false, timeout: 8000, maximumAge: 120_000 },
        )
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [initialClarified, setInitialCity])

  return null
}
