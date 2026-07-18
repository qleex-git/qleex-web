import { useState, useCallback, useRef } from 'react'
import { usePermission } from '@/hooks/usePermission'
import { useCurrentLocation } from '@/lib/location/geolocation'
import { useGeoPromptStore } from '@/stores/geoPrompt'
import type { MasterSort } from '@/types/api'

/**
 * Catalog-specific geolocation orchestration (URL sync + sort restore).
 * The raw permission/getCurrentPosition state machine lives in
 * `@/lib/location/geolocation` — this hook is the catalog orchestrator.
 */
/** Default "рядом" radius when the user enables it without picking one. */
export const DEFAULT_NEARBY_RADIUS_KM = 10

interface UseCatalogGeoOptions {
  nearbyActive: boolean
  currentSort: MasterSort
  updateUrl: (updates: Record<string, string | undefined>) => void
}

export function useCatalogGeo({ nearbyActive, currentSort, updateUrl }: UseCatalogGeoOptions) {
  const [showGeoPrompt, setShowGeoPrompt] = useState(false)
  const [geoError, setGeoError] = useState<string | null>(null)
  const geoPermission = usePermission('geolocation')
  // The GPS priming card (LocationAutoPrompt) owns a soft permission sheet on
  // discovery pages. While it's the active ask we must NOT open a second,
  // identical sheet from the catalog — that would stack two modals + two
  // getCurrentPosition calls. This flag lets us defer to it.
  const gpsAskActive = useGeoPromptStore((s) => s.gpsAskActive)
  const { request } = useCurrentLocation()
  const prevSortRef = useRef<MasterSort>('DEFAULT')
  // Radius the user chose while location wasn't known yet — applied once the
  // permission grant lands (the LocationPrePrompt grant path calls
  // applyGeoLocation with no explicit radius, so it reads this).
  const pendingRadiusRef = useRef<number>(DEFAULT_NEARBY_RADIUS_KM)

  const applyGeoLocation = useCallback((coords: { lat: number; lng: number }, radiusKm?: number) => {
    setGeoError(null)
    updateUrl({
      latitude: coords.lat.toFixed(4),
      longitude: coords.lng.toFixed(4),
      radiusKm: String(radiusKm ?? pendingRadiusRef.current),
      sort: 'DISTANCE',
    })
  }, [updateUrl])

  const clearNearby = useCallback(() => {
    const restoredSort = prevSortRef.current
    updateUrl({
      latitude: undefined,
      longitude: undefined,
      radiusKm: undefined,
      sort: restoredSort !== 'DISTANCE' ? restoredSort : undefined,
    })
    setGeoError(null)
  }, [updateUrl])

  // Turn "рядом" ON with a target radius. Acquires location (granted → silent;
  // prompt → soft sheet; denied → recoverable hint), remembering the radius so
  // the grant path applies it.
  const activateNearby = useCallback((radiusKm: number) => {
    pendingRadiusRef.current = radiusKm
    prevSortRef.current = currentSort !== 'DISTANCE' ? currentSort : 'DEFAULT'
    if (geoPermission.isGranted) {
      void request().then((coords) => {
        if (coords) applyGeoLocation(coords, radiusKm)
        else setGeoError('Не удалось определить местоположение')
      })
    } else if (geoPermission.isDenied) {
      setGeoError('Геолокация отключена. Включите в настройках браузера.')
    } else if (!gpsAskActive) {
      // Only open our own soft prompt when the GPS priming card isn't already
      // asking. If it is, defer — the user is mid-decision; once they grant,
      // a later chip tap takes the silent granted path above.
      setShowGeoPrompt(true)
    }
  }, [currentSort, geoPermission, request, applyGeoLocation, gpsAskActive])

  const handleNearbyToggle = useCallback(() => {
    if (nearbyActive) clearNearby()
    else activateNearby(DEFAULT_NEARBY_RADIUS_KM)
  }, [nearbyActive, clearNearby, activateNearby])

  // Radius-chip driver: null clears "рядом"; a number refines the radius if
  // location is already known, otherwise acquires it with that radius (one tap).
  const setRadius = useCallback((radiusKm: number | null) => {
    if (radiusKm == null) {
      if (nearbyActive) clearNearby()
      return
    }
    if (nearbyActive) {
      setGeoError(null)
      updateUrl({ radiusKm: String(radiusKm), sort: 'DISTANCE' })
    } else {
      activateNearby(radiusKm)
    }
  }, [nearbyActive, updateUrl, clearNearby, activateNearby])

  return {
    showGeoPrompt,
    setShowGeoPrompt,
    geoError,
    setGeoError,
    geoPermission,
    applyGeoLocation,
    handleNearbyToggle,
    setRadius,
    /** True while the GPS priming card owns the permission ask — consumers
     *  should disable their own nearby controls to avoid a double sheet. */
    gpsAskActive,
  }
}
