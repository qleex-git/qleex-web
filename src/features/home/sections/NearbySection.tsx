'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ChevronRight, Home } from 'lucide-react'
import { useMastersList } from '@/hooks/useMasters'
import { useSavedAddresses } from '@/hooks/useSavedAddresses'
import { useCurrentLocation } from '@/lib/location/geolocation'
import type { LatLng } from '@/lib/location/types'
import { HomeMasterCard } from './HomeMasterCard'

/**
 * "Рядом с вами" — discovery shortcut on the home page.
 *
 * Data source priority (first match wins):
 *   1. active user geolocation (`useCatalogGeo` permission state = granted)
 *   2. saved HOME address (useful for returning auth'd users who prefer
 *      not to share browser geo)
 *   3. hidden — if neither is available, we render nothing so the home
 *      page doesn't ship an empty CTA to anonymous visitors
 *
 * Query: `/public/masters?sort=DISTANCE&latitude=&longitude=&radiusKm=3`
 * limited to 5 results — a quick peek, not a full map. The radius is
 * deliberately tight so the section feels "walking distance" rather
 * than a catalog shortcut.
 */
export function NearbySection() {
  const { permission, request } = useCurrentLocation()
  const [geoCoords, setGeoCoords] = useState<LatLng | null>(null)
  const savedAddresses = useSavedAddresses()
  const requestedRef = useRef(false)

  // Silent geolocation — only auto-request when the browser has already
  // granted permission from a prior visit. A fresh user who never
  // granted geo sees the HOME fallback (if set) or no section at all.
  useEffect(() => {
    let cancelled = false
    // Run-once gate (set synchronously) so React Strict Mode's dev double-invoke
    // can't fire two concurrent getCurrentPosition lookups — same guard pattern
    // as CityProvider's silent refine.
    if (permission === 'granted' && !geoCoords && !requestedRef.current) {
      requestedRef.current = true
      void request().then((coords) => {
        if (!cancelled && coords) setGeoCoords(coords)
      })
    }
    return () => { cancelled = true }
  }, [permission, geoCoords, request])

  const origin = useMemo<{ lat: number; lng: number; source: 'geo' | 'home' } | null>(() => {
    // Guard against non-finite / (0,0) coords — they'd produce a nonsensical
    // DISTANCE query (and 'NaN'/'Infinity' in the URL) rather than a no-op.
    const valid = (lat: number, lng: number) =>
      Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0)
    if (geoCoords && valid(geoCoords.lat, geoCoords.lng)) return { lat: geoCoords.lat, lng: geoCoords.lng, source: 'geo' }
    const home = savedAddresses.data?.find((a) => a.label === 'HOME')
    if (home && valid(home.latitude, home.longitude)) return { lat: home.latitude, lng: home.longitude, source: 'home' }
    return null
  }, [geoCoords, savedAddresses.data])

  // Hooks must run unconditionally, so we still call the query when
  // there's no origin — but we pass a sort that never triggers a geo
  // filter on the backend, and short-circuit the UI below. React Query
  // dedups by key, so the extra call is cheap and the cache entry is
  // shared with any other call that happens to match the default sort.
  const { data: masters, isLoading } = useMastersList(
    origin
      ? { sort: 'DISTANCE', latitude: origin.lat, longitude: origin.lng, radiusKm: 3 }
      : { sort: 'POPULAR' },
  )

  if (!origin) return null

  const visible = (masters ?? []).slice(0, 5)
  if (!isLoading && visible.length === 0) return null

  return (
    <section className="px-4 py-6 sm:px-6">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-[20px] font-bold text-foreground">Рядом с вами</h2>
          {origin.source === 'home' && (
            <span className="inline-flex items-center gap-1 rounded-full border border-border-rest bg-card px-2 py-0.5 text-[11px] font-medium text-text-muted">
              <Home size={11} aria-hidden="true" /> От дома
            </span>
          )}
        </div>
        <Link
          // Encode the real origin — the catalog activates nearby mode from
          // ?latitude/?longitude (the old ?near param was consumed nowhere, so
          // DISTANCE sort had no origin and degraded to default ordering).
          href={`/masters?sort=DISTANCE&latitude=${origin.lat.toFixed(4)}&longitude=${origin.lng.toFixed(4)}&radiusKm=10`}
          className="inline-flex items-center gap-0.5 text-[13px] font-medium text-primary"
        >
          Все рядом
          <ChevronRight size={14} />
        </Link>
      </div>

      {isLoading && <NearbySkeleton />}

      {!isLoading && visible.length > 0 && (
        <div className="flex gap-3 overflow-x-auto scrollbar-none pb-2">
          {visible.map((master) => (
            <div key={master.id} className="w-[220px] shrink-0">
              <HomeMasterCard master={master} imageSizes="220px" />
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

function NearbySkeleton() {
  return (
    <div className="flex gap-3 overflow-x-auto scrollbar-none pb-2">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="h-40 w-[220px] shrink-0 rounded-2xl motion-shimmer" />
      ))}
    </div>
  )
}
