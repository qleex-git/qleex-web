import { useState, useCallback, useRef } from 'react'
import { usePermission } from '@/hooks/usePermission'
import { useCurrentLocation } from '@/lib/location/geolocation'
import type { MasterSort } from '@/types/api'

/**
 * Catalog-specific geolocation orchestration (URL sync + sort restore).
 * The raw permission/getCurrentPosition state machine lives in
 * `@/lib/location/geolocation` — this hook is the catalog orchestrator.
 */
interface UseCatalogGeoOptions {
  nearbyActive: boolean
  currentSort: MasterSort
  updateUrl: (updates: Record<string, string | undefined>) => void
}

export function useCatalogGeo({ nearbyActive, currentSort, updateUrl }: UseCatalogGeoOptions) {
  const [showGeoPrompt, setShowGeoPrompt] = useState(false)
  const [geoError, setGeoError] = useState<string | null>(null)
  const geoPermission = usePermission('geolocation')
  const { request } = useCurrentLocation()
  const prevSortRef = useRef<MasterSort>('DEFAULT')

  const applyGeoLocation = useCallback((coords: { lat: number; lng: number }) => {
    setGeoError(null)
    updateUrl({
      latitude: coords.lat.toFixed(4),
      longitude: coords.lng.toFixed(4),
      radiusKm: '10',
      sort: 'DISTANCE',
    })
  }, [updateUrl])

  const handleNearbyToggle = useCallback(() => {
    if (nearbyActive) {
      const restoredSort = prevSortRef.current
      updateUrl({
        latitude: undefined,
        longitude: undefined,
        radiusKm: undefined,
        sort: restoredSort !== 'DISTANCE' ? restoredSort : undefined,
      })
      setGeoError(null)
      return
    }
    prevSortRef.current = currentSort !== 'DISTANCE' ? currentSort : 'DEFAULT'

    if (geoPermission.isGranted) {
      void request().then((coords) => {
        if (coords) applyGeoLocation(coords)
        else setGeoError('Не удалось определить местоположение')
      })
    } else if (geoPermission.isDenied) {
      setGeoError('Геолокация отключена. Включите в настройках браузера.')
    } else {
      setShowGeoPrompt(true)
    }
  }, [nearbyActive, currentSort, updateUrl, geoPermission, applyGeoLocation, request])

  return {
    showGeoPrompt,
    setShowGeoPrompt,
    geoError,
    setGeoError,
    geoPermission,
    applyGeoLocation,
    handleNearbyToggle,
  }
}
