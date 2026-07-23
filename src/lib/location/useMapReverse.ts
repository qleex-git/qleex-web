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
  {
    initialAddress,
    initialCoords,
    cityHint,
    autoLocate = false,
  }: { initialAddress?: string; initialCoords?: LatLng | null; cityHint?: string; autoLocate?: boolean },
) {
  const { request, isRequesting } = useCurrentLocation()
  const mapRef = useRef<MapRef | null>(null)

  // Preview (live) — the owner commits it only on confirm.
  const [previewAddress, setPreviewAddress] = useState(initialAddress ?? '')
  const [previewCoords, setPreviewCoords] = useState<LatLng | null>(initialCoords ?? null)
  const [precision, setPrecision] = useState<PrecisionLevel>(initialCoords ? 'EXACT' : 'NONE')
  const [geoSource, setGeoSource] = useState<GeoLocation['geoSource']>(initialCoords ? 'DADATA' : 'MANUAL')
  const [landmark, setLandmark] = useState<string | undefined>(undefined)
  // Canonical address ids — captured from the picked suggestion / reverse result,
  // forwarded to the upsert so saves carry a stable de-dup key.
  const [fiasId, setFiasId] = useState<string | undefined>(undefined)
  const [kladrId, setKladrId] = useState<string | undefined>(undefined)

  const [initialCenter] = useState<LatLng>(initialCoords ?? DEFAULT_MAP_CENTER)
  const [lifted, setLifted] = useState(false)
  const [zoomTooFar, setZoomTooFar] = useState(false)
  const [reverseBusy, setReverseBusy] = useState(false)
  const [reverseFailed, setReverseFailed] = useState(false)

  // Count of programmatic flyTo's whose settle (moveEnd) must NOT trigger a
  // reverse. A counter, not a boolean: maplibre fires `movestart` synchronously
  // inside flyTo, so a flag cleared in handleMoveStart would be dead before the
  // moveEnd 600ms later — that defeated suppression and let the moveEnd reverse
  // overwrite a freshly-picked suggestion (EXACT/DADATA → AREA/GEOCODER_REVERSE).
  // Each flyTo bumps this; each settle consumes one. User drags (no flyTo) leave
  // it at 0 and reverse normally.
  const flyingRef = useRef(0)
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
    flyingRef.current += 1
    setZoomTooFar(false) // flyTo always lands at a usable zoom → drop a stale «приблизьте карту»
    mapRef.current?.flyTo({ center: [lng, lat], zoom, duration: 600 })
  }, [])

  /** Search-field change: a suggestion with coords flies there; free text drops coords. */
  const handleSearchChange = useCallback(
    (text: string, lat?: number, lng?: number, meta?: { fiasId?: string; kladrId?: string }) => {
      setReverseFailed(false)
      if (lat != null && lng != null) {
        setPreviewAddress(text)
        setPreviewCoords({ lat, lng })
        setPrecision('EXACT')
        setGeoSource('DADATA')
        setLandmark(undefined)
        setFiasId(meta?.fiasId)
        setKladrId(meta?.kladrId)
        flyTo(lat, lng)
      } else {
        setPreviewAddress(text)
        setPreviewCoords(null)
        setPrecision('NONE')
        setGeoSource('MANUAL')
        setLandmark(undefined) // drop a stale landmark from a prior reverse/suggestion
        setFiasId(undefined)
        setKladrId(undefined)
      }
    },
    [flyTo],
  )

  // sourceOverride: the geolocate path resolves the address by reverse-geocoding
  // a BROWSER-GPS point — the provenance is BROWSER, not GEOCODER_REVERSE.
  const runReverse = useCallback((lat: number, lng: number, sourceOverride?: GeoLocation['geoSource']) => {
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
        // Unresolvable point — drop stale ids so they can't pair with a later manual edit.
        if (!s) { setReverseFailed(true); setFiasId(undefined); setKladrId(undefined); return }
        const high = isHighConfidence(s)
        setPreviewAddress(formatShortAddress(s, cityHint) || s.value)
        setPreviewCoords({ lat, lng })
        setPrecision(high ? 'EXACT' : 'AREA')
        setGeoSource(sourceOverride ?? 'GEOCODER_REVERSE')
        setLandmark(landmarkFromSuggestion(s))
        setFiasId(s.data?.fias_id)
        setKladrId(s.data?.kladr_id)
      })
      .catch(() => { if (!ctrl.signal.aborted) setReverseFailed(true) })
      .finally(() => { if (!ctrl.signal.aborted) setReverseBusy(false) })
  }, [cityHint])

  // A4 — name the CURRENT pin manually when the geocoder has no address for it
  // (новостройки lag DaData). The dropped pin's coords stay the source of truth
  // (routable → navigate deep links work); only the address text is user-supplied.
  const setManualName = useCallback((text: string) => {
    setPreviewAddress(text)
    setPrecision('EXACT') // the pin itself is a precise routable point
    setGeoSource('MANUAL')
    setFiasId(undefined)
    setKladrId(undefined)
  }, [])

  const handleMoveStart = useCallback(() => {
    setLifted(true)
    // Do NOT touch flyingRef here — maplibre fires movestart for programmatic
    // flyTo too, so clearing it would defeat the moveEnd suppression below.
  }, [])

  const handleMoveEnd = useCallback((center: LatLng, zoom: number) => {
    setLifted(false)
    if (flyingRef.current > 0) { flyingRef.current -= 1; return } // settle of a programmatic fly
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
      flyTo(coords.lat, coords.lng)
      runReverse(coords.lat, coords.lng, 'BROWSER') // provenance stays BROWSER through the reverse
    }
  }, [request, flyTo, runReverse])

  // Auto-locate on open (delivery-app pattern): once the map is loaded, prompt
  // for geolocation and centre on the user — but only for a NEW address (editing
  // an existing point must not jump away from it). Fires once per mount; the
  // browser permission banner surfaces here. Denied/unsupported still degrade
  // silently — `request()` no longer short-circuits on a queried `denied` (it
  // attempts, because that state is unreliable across engines), but a blocked
  // permission rejects instantly with no dialog and resolves to null, so the
  // manual search/drag flow is unaffected either way.
  const autoLocatedRef = useRef(false)
  const handleMapLoad = useCallback(() => {
    if (!autoLocate || initialCoords || autoLocatedRef.current) return
    autoLocatedRef.current = true
    handleGeolocate()
  }, [autoLocate, initialCoords, handleGeolocate])

  useEffect(() => () => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    abortRef.current?.abort()
  }, [])

  // Stable object identities — so consumers that pass these (or derive callbacks
  // from them) to memoised children don't churn on every unrelated render.
  const preview = useMemo(
    () => ({ address: previewAddress, coords: previewCoords, precision, geoSource, landmark, fiasId, kladrId }),
    [previewAddress, previewCoords, precision, geoSource, landmark, fiasId, kladrId],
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
    handleMapLoad,
    setManualName,
  }
}
