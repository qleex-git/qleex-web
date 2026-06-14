'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { MapRef } from 'react-map-gl/maplibre'
import { Crosshair, MapPin, Loader2 } from 'lucide-react'
import { AddressInput } from './AddressInput'
import { LazyMapView } from '@/components/shared/LazyMapView'
import {
  searchAddress,
  reverseGeocode,
  isHighConfidence,
  landmarkFromSuggestion,
  formatShortAddress,
} from '@/lib/location/geocoding'
import { useCurrentLocation } from '@/lib/location/geolocation'
import type { PrecisionLevel, Location as GeoLocation, LatLng } from '@/lib/location/types'
import { cn } from '@/lib/utils'

export interface MasterAddressResult {
  address: string
  lat?: number
  lng?: number
  precisionLevel: PrecisionLevel
  geoSource: GeoLocation['geoSource']
  landmark?: string
}

interface MasterAddressPickerProps {
  /** Current committed address string (for editing an existing profile). */
  value: string
  /** Committed coords (for re-centering when editing). */
  initialCoords?: LatLng | null
  /** Bias suggestions + initial map centre to this city. */
  cityHint?: string
  error?: boolean
  needsVerification?: boolean
  /** Fired ONLY when the user confirms — panning alone never commits. */
  onChange: (result: MasterAddressResult) => void
}

const DEFAULT_CENTER: LatLng = { lat: 55.7558, lng: 37.6173 } // Moscow
const HOUSE_ZOOM = 17
const MIN_REVERSE_ZOOM = 16 // below this the map centre is meaningless
const REVERSE_DEBOUNCE_MS = 300
const SESSION_REVERSE_CAP = 60 // soft per-mount guard against quota burn

/**
 * Map-centric address picker (Uber/Я.Go/Самокат pattern): the map is visible up
 * front with a fixed centre pin; the user pans the map under the pin (or searches
 * / taps / geolocates) and the address resolves via reverse geocoding. A live
 * PREVIEW updates as they pan; the value is committed only on «Подтвердить».
 *
 * Stays on DaData (free, storage-legal) + OpenFreeMap. Reuses reverseGeocode
 * (LRU + AbortController dedup), AddressInput, useCurrentLocation, MapView's
 * additive centre-pin props.
 */
export function MasterAddressPicker({
  value,
  initialCoords,
  cityHint,
  error,
  needsVerification,
  onChange,
}: MasterAddressPickerProps) {
  const { request, isRequesting } = useCurrentLocation()

  const mapRef = useRef<MapRef | null>(null)
  // Preview (live) state — committed to the parent only on confirm.
  const [previewAddress, setPreviewAddress] = useState(value)
  const [previewCoords, setPreviewCoords] = useState<LatLng | null>(initialCoords ?? null)
  const [precision, setPrecision] = useState<PrecisionLevel>(initialCoords ? 'EXACT' : 'NONE')
  const [geoSource, setGeoSource] = useState<GeoLocation['geoSource']>(initialCoords ? 'DADATA' : 'MANUAL')
  const [landmark, setLandmark] = useState<string | undefined>(undefined)

  const [initialCenter] = useState<LatLng>(initialCoords ?? DEFAULT_CENTER)
  const [lifted, setLifted] = useState(false)
  const [zoomTooFar, setZoomTooFar] = useState(false)
  const [reverseBusy, setReverseBusy] = useState(false)
  const [reverseFailed, setReverseFailed] = useState(false)

  // Suppress the reverse that a programmatic flyTo would trigger; cleared on the
  // first USER-initiated movestart so a manual pan right after isn't swallowed.
  const justFlewRef = useRef(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const reverseCountRef = useRef(0)

  // Resolve an initial centre when only the city is known (no coords yet):
  // forward-geocode the city so we don't drop the user in the ocean.
  useEffect(() => {
    if (initialCoords || !cityHint) return
    let cancelled = false
    searchAddress(cityHint, { count: 1 }).then((res) => {
      const d = res[0]?.data
      const lat = d?.geo_lat ? parseFloat(d.geo_lat) : undefined
      const lng = d?.geo_lon ? parseFloat(d.geo_lon) : undefined
      if (!cancelled && lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng)) {
        mapRef.current?.flyTo({ center: [lng, lat], zoom: 12, duration: 0 })
      }
    })
    return () => { cancelled = true }
  }, [cityHint, initialCoords])

  const flyTo = useCallback((lat: number, lng: number, zoom = HOUSE_ZOOM) => {
    justFlewRef.current = true
    mapRef.current?.flyTo({ center: [lng, lat], zoom, duration: 600 })
  }, [])

  // Address search field: a suggestion with coords flies the map there; free text
  // drops coords (manual entry → backend re-verifies).
  const handleSearchChange = useCallback((text: string, lat?: number, lng?: number) => {
    setReverseFailed(false)
    if (lat != null && lng != null) {
      setPreviewAddress(text)
      setPreviewCoords({ lat, lng })
      setPrecision('EXACT')
      setGeoSource('DADATA')
      setLandmark(undefined)
      flyTo(lat, lng)
    } else {
      setPreviewAddress(text)
      setPreviewCoords(null)
      setPrecision(text.trim() ? 'NONE' : 'NONE')
      setGeoSource('MANUAL')
    }
  }, [flyTo])

  const runReverse = useCallback((lat: number, lng: number) => {
    if (reverseCountRef.current >= SESSION_REVERSE_CAP) return
    abortRef.current?.abort()
    const ctrl = new AbortController()
    abortRef.current = ctrl
    reverseCountRef.current += 1
    setReverseBusy(true)
    setReverseFailed(false)
    reverseGeocode({ lat, lng }, { signal: ctrl.signal })
      .then((s) => {
        if (ctrl.signal.aborted) return
        if (!s) { setReverseFailed(true); return }
        const high = isHighConfidence(s)
        setPreviewAddress(formatShortAddress(s, cityHint) || s.value)
        setPreviewCoords({ lat, lng })
        setPrecision(high ? 'EXACT' : 'AREA')
        setGeoSource('GEOCODER_REVERSE')
        setLandmark(landmarkFromSuggestion(s))
      })
      .catch(() => { if (!ctrl.signal.aborted) setReverseFailed(true) })
      .finally(() => { if (!ctrl.signal.aborted) setReverseBusy(false) })
  }, [cityHint])

  const handleMoveStart = useCallback(() => {
    setLifted(true)
    // A user-initiated drag after a flyTo must re-enable reverse.
    justFlewRef.current = false
  }, [])

  const handleMoveEnd = useCallback((center: LatLng, zoom: number) => {
    setLifted(false)
    if (justFlewRef.current) { justFlewRef.current = false; return }
    if (zoom < MIN_REVERSE_ZOOM) { setZoomTooFar(true); return }
    setZoomTooFar(false)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => runReverse(center.lat, center.lng), REVERSE_DEBOUNCE_MS)
  }, [runReverse])

  const handleMapTap = useCallback((lat: number, lng: number) => {
    flyTo(lat, lng) // recenters; the subsequent flyTo-moveEnd is suppressed, so reverse explicitly
    runReverse(lat, lng)
  }, [flyTo, runReverse])

  const handleGeolocate = useCallback(async () => {
    const coords = await request({ highAccuracy: true })
    if (coords) {
      setGeoSource('BROWSER')
      flyTo(coords.lat, coords.lng)
      runReverse(coords.lat, coords.lng)
    }
  }, [request, flyTo, runReverse])

  useEffect(() => () => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    abortRef.current?.abort()
  }, [])

  const confirm = useCallback(() => {
    onChange({
      address: previewAddress,
      lat: previewCoords?.lat,
      lng: previewCoords?.lng,
      precisionLevel: previewCoords ? precision : 'NONE',
      geoSource: previewCoords ? geoSource : 'MANUAL',
      landmark,
    })
  }, [onChange, previewAddress, previewCoords, precision, geoSource, landmark])

  const hasPoint = previewCoords != null

  return (
    <div className="space-y-2">
      <AddressInput
        value={previewAddress}
        onChange={handleSearchChange}
        cityHint={cityHint}
        error={error}
        placeholder="Начните вводить улицу и дом…"
      />

      <div className="relative overflow-hidden rounded-xl border border-border-rest">
        <LazyMapView
          mapRef={mapRef}
          center={initialCenter}
          zoom={initialCoords ? HOUSE_ZOOM : 12}
          interactive
          cooperativeGestures
          centerPin
          centerPinLifted={lifted}
          onMoveStart={handleMoveStart}
          onMoveEnd={handleMoveEnd}
          onMapClick={handleMapTap}
          className="h-[300px]"
        />

        <button
          type="button"
          onClick={handleGeolocate}
          aria-label="Моя геопозиция"
          className="absolute bottom-3 right-3 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-md transition-colors hover:bg-surface-tinted active:scale-95"
        >
          {isRequesting ? <Loader2 size={18} className="animate-spin text-primary" /> : <Crosshair size={18} className="text-primary" />}
        </button>

        <div className="pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-full bg-foreground/80 px-3 py-1 text-[12px] font-medium text-white">
          {zoomTooFar ? 'Приблизьте карту, чтобы выбрать дом' : reverseBusy ? 'Определяем адрес…' : 'Двигайте карту, чтобы выбрать точку'}
        </div>
      </div>

      {reverseFailed && (
        <p className="text-[12px] text-amber-600">
          Не удалось определить адрес по точке — введите его вручную в поле выше.
        </p>
      )}

      {!hasPoint && (previewAddress?.length ?? 0) > 0 && (
        <p className="text-[12px] text-muted-foreground">
          Адрес без точки на карте — мы проверим его вручную. Поставьте точку, чтобы он появился у клиентов сразу.
        </p>
      )}
      {needsVerification && (
        <p className="text-[12px] text-amber-600">Адрес на проверке — обычно до 1 дня.</p>
      )}

      <button
        type="button"
        onClick={confirm}
        className={cn(
          'inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-[14px] font-semibold transition-colors',
          'bg-primary text-white hover:bg-primary/90 active:scale-[0.99]',
        )}
      >
        <MapPin size={16} /> Подтвердить адрес
      </button>
    </div>
  )
}
