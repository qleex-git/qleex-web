import { describe, expect, it } from 'vitest'

import { FALLBACK_CITIES, type City } from '@/stores/city'
import backendCityIds from '@/stores/__fixtures__/backend-city-ids.json'

/**
 * DRIFT-GUARD — FALLBACK_CITIES vs the backend city registry.
 *
 * Contract
 * --------
 * `FALLBACK_CITIES` (in `src/stores/city.ts`) is the offline / SSR bootstrap
 * list. The backend registry — `GEONAME_ID_MAP` / `CityRegistry` in
 * `Qleex/src/main/kotlin/com/qleex/common/config/CityRegistry.kt` — is the
 * source of truth for which cities can be GEO-DETECTED (those with a non-null
 * `geonameId`).
 *
 * Invariant: EVERY city the backend can geo-detect MUST also exist in
 * `FALLBACK_CITIES` keyed by the same `id`. Otherwise a visitor in, say, Tomsk
 * gets cookie `qleex_city_id=tomsk` from middleware, but the SSR
 * `findFallbackCity("tomsk")` can't resolve it and silently falls back to
 * Moscow — the user sees «Похоже, вы в Москве?» despite being elsewhere.
 *
 * Until now the only guard was a code comment atop `FALLBACK_CITIES`. This test
 * is the tripwire: it FAILS when the two lists drift.
 *
 * WHEN THE BACKEND REGISTRY CHANGES you must update BOTH sides in lockstep:
 *   1. `src/stores/__fixtures__/backend-city-ids.json` — re-snapshot the ids
 *      that have a non-null `geonameId` in `GEONAME_ID_MAP`.
 *   2. `src/stores/city.ts` — add the matching `FALLBACK_CITIES` entries.
 * Updating only the snapshot (to make this test green) without adding the
 * cities to `FALLBACK_CITIES` re-introduces exactly the bug this guards. Do NOT
 * loosen the assertions to make a failure disappear.
 */

const REQUIRED_FIELDS = ['id', 'name', 'slug', 'timezone'] as const

describe('FALLBACK_CITIES drift guard', () => {
  const geonameCityIds: string[] = backendCityIds.geonameCityIds
  const fallbackIds = FALLBACK_CITIES.map((c) => c.id)
  const fallbackIdSet = new Set(fallbackIds)

  it('contains every backend geo-detectable city id (no drift)', () => {
    const missing = geonameCityIds.filter((id) => !fallbackIdSet.has(id))

    expect(
      missing,
      missing.length === 0
        ? ''
        : `backend has a geonameId for these but FALLBACK_CITIES is missing them ` +
            `— add them or regenerate the snapshot: ${JSON.stringify(missing)}`,
    ).toEqual([])
  })

  it('has no duplicate ids', () => {
    const seen = new Set<string>()
    const duplicates = new Set<string>()
    for (const id of fallbackIds) {
      if (seen.has(id)) duplicates.add(id)
      seen.add(id)
    }
    expect(
      [...duplicates],
      `FALLBACK_CITIES has duplicate ids: ${JSON.stringify([...duplicates])}`,
    ).toEqual([])
  })

  it('allows EXTRA ids beyond the backend snapshot (FE may bootstrap more)', () => {
    // Soft direction: extras are fine — assert the relationship holds one-way
    // only (snapshot ⊆ FALLBACK), never fail on FALLBACK having more.
    const extras = fallbackIds.filter((id) => !geonameCityIds.includes(id))
    // Not an error — just document/observe. Assert it's an array (never throws).
    expect(Array.isArray(extras)).toBe(true)
  })

  it('every FALLBACK_CITIES entry is well-formed (required non-empty fields)', () => {
    const malformed: Array<{ index: number; problems: string[] }> = []
    FALLBACK_CITIES.forEach((city: City, index) => {
      const problems: string[] = []
      for (const field of REQUIRED_FIELDS) {
        const value = city[field]
        if (typeof value !== 'string' || value.trim().length === 0) {
          problems.push(`${field}=${JSON.stringify(value)}`)
        }
      }
      if (problems.length > 0) malformed.push({ index, problems })
    })
    expect(
      malformed,
      `FALLBACK_CITIES has malformed entries (missing/empty required fields): ` +
        JSON.stringify(malformed),
    ).toEqual([])
  })
})
