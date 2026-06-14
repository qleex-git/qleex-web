'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { MapRef } from 'react-map-gl/maplibre'
import {
  searchAddress,
  reverseGeocode,
  isHighConfidence,
  landmarkFromSuggestion,
  formatShortAddress,
} from './geocoding'
import { useCurrentLocation } from './geolocation'
import type { LatLng, PrecisionLevel, Location as GeoLocation } from './types'

export const DEFAULT_MAP_CENTER: LatLng = { lat: 55.7558, lng: 37.6173 } // Moscow
export const HOUSE_ZOOM = 17
const MIN_REVERSE_ZOOM = 16 // below this the map centre is meaningless
const REVERSE_DEBOUNCE_MS = 300
const SESSION_REVERSE_CAP = 60 // soft per-mount guard against quota burn

/**
 * Shared map-centric reverse-geocode engine for the address pickers (Uber/Я.Go
 * pattern): the user pans the map under a fixed centre pin, and a live PREVIEW
 * resolves via reverse geocoding on settle. Encapsulates flyTo + flyTo-
 * suppression (so a programmatic fly doesn't double-reverse), zoom-gate,
 * debounce + AbortController, the per-mount cap, geolocation and the city
 * forward-geocode initial centre.
 *
 * Extracted verbatim from MasterAddressPicker so MasterAddressPicker and the
 * unified <AddressPicker> share one battle-tested engine. The owner reads
 * `preview` for its confirm/output mapping; panning never commits.
 *
 * Note: `initialAddress`/`initialCoords` seed state ONCE — later prop changes are
 * ignored. Remount via a React `key` to reset on async load (e.g. profile fetch).
 */
export function useMapReverse(
  { initialAddress, initialCoords, cityHint }: { initialAddress?: string; initialCoords?: LatLng | null; cityHint?: string },
) {
  const { request, isRequesting } = useCurrentLocation()
  const mapRef = useRef<MapRef | null>(null)

  // Preview (live) — the owner commits it only on confirm.
  const [previewAddress, setPreviewAddress] = useState(initialAddress ?? '')
  const [previewCoords, setPreviewCoords] = useState<LatLng | null>(initialCoords ?? null)
  const [precision, setPrecision] = useState<PrecisionLevel>(initialCoords ? 'EXACT' : 'NONE')
  const [geoSource, setGeoSource] = useState<GeoLocation['geoSource']>(initialCoords ? 'DADATA' : 'MANUAL')
  const [landmark, setLandmark] = useState<string | undefined>(undefined)

  const [initialCenter] = useState<LatLng>(initialCoords ?? DEFAULT_MAP_CENTER)
  const [lifted, setLifted] = useState(false)
  const [zoomTooFar, setZoomTooFar] = useState(false)
  const [reverseBusy, setReverseBusy] = useState(false)
  const [reverseFailed, setReverseFailed] = useState(false)

  const justFlewRef = useRef(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const reverseCountRef = useRef(0)

  // City-only initial centre: forward-geocode the city so we never drop the user
  // in the ocean.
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
    setZoomTooFar(false) // flyTo always lands at a usable zoom → drop a stale «приблизьте карту»
    mapRef.current?.flyTo({ center: [lng, lat], zoom, duration: 600 })
  }, [])

  /** Search-field change: a suggestion with coords flies there; free text drops coords. */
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
      setPrecision('NONE')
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
    justFlewRef.current = false // a user drag after a flyTo must re-enable reverse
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
    flyTo(lat, lng) // recenters; the flyTo-moveEnd is suppressed, so reverse explicitly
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

  // Stable object identities — so consumers that pass these (or derive callbacks
  // from them) to memoised children don't churn on every unrelated render.
  const preview = useMemo(
    () => ({ address: previewAddress, coords: previewCoords, precision, geoSource, landmark }),
    [previewAddress, previewCoords, precision, geoSource, landmark],
  )
  const ui = useMemo(
    () => ({ lifted, zoomTooFar, reverseBusy, reverseFailed }),
    [lifted, zoomTooFar, reverseBusy, reverseFailed],
  )

  return {
    mapRef,
    initialCenter,
    preview,
    ui,
    isRequesting,
    handleSearchChange,
    handleMoveStart,
    handleMoveEnd,
    handleMapTap,
    handleGeolocate,
  }
}
