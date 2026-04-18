'use client'

import { useCallback, useState } from 'react'
import Map, { Marker, Popup, NavigationControl } from 'react-map-gl/maplibre'
import 'maplibre-gl/dist/maplibre-gl.css'
import './MapView.css'
import { cn } from '@/lib/utils'
import { MAP_STYLE_URL } from '@/lib/location/tile-config'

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
}: MapViewProps) {
  const [popupMarker, setPopupMarker] = useState<MapMarker | null>(null)

  const handleMarkerClick = useCallback((marker: MapMarker) => {
    onMarkerClick?.(marker.id)
    if (renderPopup) {
      setPopupMarker(prev => prev?.id === marker.id ? null : marker)
    }
  }, [onMarkerClick, renderPopup])

  const handleMapClick = useCallback(() => {
    setPopupMarker(null)
  }, [])

  return (
    <div className={cn('overflow-hidden', className)} style={{ width: '100%', height: '100%' }}>
    <Map
      initialViewState={{
        longitude: center.lng,
        latitude: center.lat,
        zoom,
      }}
      style={{ width: '100%', height: '100%' }}
      mapStyle={MAP_STYLE_URL}
      attributionControl={false}
      dragPan={interactive}
      scrollZoom={interactive}
      doubleClickZoom={interactive}
      touchZoomRotate={interactive}
      touchPitch={false}
      pitchWithRotate={false}
      onClick={handleMapClick}
    >
      {interactive && <NavigationControl position="top-right" showCompass={false} />}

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
