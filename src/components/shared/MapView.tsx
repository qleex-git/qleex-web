'use client'

import { useCallback, useState } from 'react'
import Map, { Marker, Popup, NavigationControl, Source, Layer, type MapRef } from 'react-map-gl/maplibre'
import 'maplibre-gl/dist/maplibre-gl.css'
import './MapView.css'
import { cn } from '@/lib/utils'
import { MAP_STYLE_URL } from '@/lib/location/tile-config'
import { circlePolygon } from '@/lib/location/geo-circle'

// Default: Ekaterinburg (app default city)
const DEFAULT_CENTER = { lat: 56.8389, lng: 60.6057 }

export interface MapMarker {
  id: string
  lat: number
  lng: number
  label?: string
}

interface MapViewProps {
  center?: { lat: number; lng: number }
  zoom?: number
  markers?: MapMarker[]
  selectedMarkerId?: string | null
  onMarkerClick?: (id: string) => void
  hoveredMarkerId?: string | null
  className?: string
  interactive?: boolean
  renderMarker?: (marker: MapMarker, isSelected: boolean, isHovered: boolean) => React.ReactNode
  renderPopup?: (marker: MapMarker) => React.ReactNode
  children?: React.ReactNode
  // ── Address-picker extensions (additive; markers/popup contract unchanged) ──
  /** Forwarded to react-map-gl `<Map ref>` so callers can imperatively flyTo. */
  mapRef?: React.Ref<MapRef>
  onMoveStart?: () => void
  onMoveEnd?: (center: { lat: number; lng: number }, zoom: number) => void
  /** Tap on the map surface → coordinates (e.g. tap-to-place a pin). */
  onMapClick?: (lat: number, lng: number) => void
  /** Fixed CSS pin pinned to the map centre (the map moves under it). */
  centerPin?: boolean
  /** Whether the centre pin is "lifted" (while the map is being dragged). */
  centerPinLifted?: boolean
  /** maplibre cooperativeGestures — require two-finger/ctrl to zoom (no scroll-steal). */
  cooperativeGestures?: boolean
  /** Fires once the map instance is fully loaded (mapRef is now usable for flyTo). */
  onLoad?: () => void
  /** Fires on a maplibre error (e.g. tile/style host unreachable). */
  onError?: () => void
  /** Translucent service-zone circle (e.g. a master's at-home travel radius). */
  radiusCircle?: { center: { lat: number; lng: number }; radiusKm: number }
}

export function MapView({
  center = DEFAULT_CENTER,
  zoom = 12,
  markers = [],
  selectedMarkerId = null,
  onMarkerClick,
  hoveredMarkerId = null,
  className,
  interactive = true,
  renderMarker,
  renderPopup,
  children,
  mapRef,
  onMoveStart,
  onMoveEnd,
  onMapClick,
  centerPin = false,
  centerPinLifted = false,
  cooperativeGestures = false,
  onLoad,
  onError,
  radiusCircle,
}: MapViewProps) {
  const [popupMarker, setPopupMarker] = useState<MapMarker | null>(null)

  const handleMarkerClick = useCallback((marker: MapMarker) => {
    onMarkerClick?.(marker.id)
    if (renderPopup) {
      setPopupMarker(prev => prev?.id === marker.id ? null : marker)
    }
  }, [onMarkerClick, renderPopup])

  const handleMapClick = useCallback((lat?: number, lng?: number) => {
    setPopupMarker(null)
    if (lat !== undefined && lng !== undefined) onMapClick?.(lat, lng)
  }, [onMapClick])

  return (
    <div className={cn('relative overflow-hidden', className)} style={{ width: '100%', height: '100%' }}>
    <Map
      ref={mapRef}
      initialViewState={{
        longitude: center.lng,
        latitude: center.lat,
        zoom,
      }}
      style={{ width: '100%', height: '100%' }}
      mapStyle={MAP_STYLE_URL}
      attributionControl={false}
      dragPan={interactive}
      scrollZoom={interactive && !cooperativeGestures}
      doubleClickZoom={interactive}
      touchZoomRotate={interactive}
      touchPitch={false}
      pitchWithRotate={false}
      cooperativeGestures={cooperativeGestures}
      onLoad={onLoad ? () => onLoad() : undefined}
      onError={onError ? () => onError() : undefined}
      onMoveStart={onMoveStart}
      onMoveEnd={(e) => {
        if (!onMoveEnd) return
        const c = e.target.getCenter()
        onMoveEnd({ lat: c.lat, lng: c.lng }, e.target.getZoom())
      }}
      onClick={(e) => handleMapClick(e.lngLat.lat, e.lngLat.lng)}
    >
      {interactive && <NavigationControl position="top-right" showCompass={false} />}

      {radiusCircle && radiusCircle.radiusKm > 0 && (
        <Source id="service-radius" type="geojson" data={circlePolygon(radiusCircle.center, radiusCircle.radiusKm)}>
          <Layer id="service-radius-fill" type="fill" paint={{ 'fill-color': '#7c3aed', 'fill-opacity': 0.1 }} />
          <Layer id="service-radius-line" type="line" paint={{ 'line-color': '#7c3aed', 'line-width': 1.5, 'line-opacity': 0.5 }} />
        </Source>
      )}

      {markers.map((marker) => {
        const isSelected = marker.id === selectedMarkerId
        const isHovered = marker.id === hoveredMarkerId
        return (
          <Marker
            key={marker.id}
            longitude={marker.lng}
            latitude={marker.lat}
            anchor="bottom"
            onClick={(e) => {
              e.originalEvent.stopPropagation()
              handleMarkerClick(marker)
            }}
          >
            {renderMarker ? (
              renderMarker(marker, isSelected, isHovered)
            ) : (
              <DefaultPin isSelected={isSelected} />
            )}
          </Marker>
        )
      })}

      {popupMarker && renderPopup && (
        <Popup
          longitude={popupMarker.lng}
          latitude={popupMarker.lat}
          anchor="bottom"
          offset={[0, -40]}
          closeOnClick={false}
          onClose={() => setPopupMarker(null)}
          className="qleex-map-popup"
          maxWidth="300px"
        >
          {renderPopup(popupMarker)}
        </Popup>
      )}

      {children}
    </Map>
    {centerPin && (
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 z-10"
        style={{ transform: `translate(-50%, ${centerPinLifted ? '-100%' : '-90%'})`, transition: 'transform 160ms ease' }}
      >
        <CenterPin lifted={centerPinLifted} />
      </div>
    )}
    </div>
  )
}

/** Fixed centre pin for the map-centric address picker (the map moves under it). */
function CenterPin({ lifted }: { lifted: boolean }) {
  return (
    <div className="flex flex-col items-center">
      <svg width="32" height="42" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg"
        style={{ filter: 'drop-shadow(0 3px 4px rgba(0,0,0,0.3))' }}>
        <path d="M14 0C6.268 0 0 6.268 0 14c0 10.5 14 22 14 22s14-11.5 14-22C28 6.268 21.732 0 14 0z" fill="var(--q-primary)" />
        <circle cx="14" cy="14" r="5" fill="white" />
      </svg>
      {/* Ground shadow shrinks as the pin lifts — signals "the map moves, not the pin". */}
      <div
        className="rounded-full bg-black/25"
        style={{ width: lifted ? 6 : 10, height: lifted ? 2 : 3, marginTop: lifted ? 6 : 1, transition: 'all 160ms ease' }}
      />
    </div>
  )
}

function DefaultPin({ isSelected }: { isSelected: boolean }) {
  return (
    <svg width="28" height="36" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M14 0C6.268 0 0 6.268 0 14c0 10.5 14 22 14 22s14-11.5 14-22C28 6.268 21.732 0 14 0z"
        fill={isSelected ? 'var(--q-primary)' : '#6B5B6E'}
      />
      <circle cx="14" cy="14" r="5" fill="white" />
    </svg>
  )
}
