'use client'

import { useState, useMemo, useCallback, useRef } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import Map, { Marker, Popup, NavigationControl, type MapRef } from 'react-map-gl/maplibre'
import 'maplibre-gl/dist/maplibre-gl.css'
import '@/components/shared/MapView.css'
import { PricePillPin } from '@/components/shared/QleexMapPin'
import { MapPopupCard } from '@/components/shared/MapPopupCard'
import { MasterCard } from '@/components/shared/MasterCard'
import { MapPin } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { MAP_STYLE_URL } from '@/lib/location/tile-config'
import { createClusterer, type ClusterablePoint } from '@/lib/location/clustering'
import type { BBox } from '@/lib/location/types'
import type { MasterProfileSummary } from '@/types/api'

type GeoMaster = MasterProfileSummary & { latitude: number; longitude: number }

/** Known city centers (fallback when no user geolocation) */
const CITY_CENTERS: Record<string, { lat: number; lng: number }> = {
  'Москва': { lat: 55.7558, lng: 37.6173 },
  'Санкт-Петербург': { lat: 59.9343, lng: 30.3351 },
  'Новосибирск': { lat: 55.0084, lng: 82.9357 },
  'Екатеринбург': { lat: 56.8389, lng: 60.6057 },
  'Казань': { lat: 55.7887, lng: 49.1221 },
  'Нижний Новгород': { lat: 56.2965, lng: 43.9361 },
  'Челябинск': { lat: 55.1644, lng: 61.4368 },
  'Самара': { lat: 53.1959, lng: 50.1002 },
  'Уфа': { lat: 54.7348, lng: 55.9579 },
  'Красноярск': { lat: 56.0097, lng: 92.8526 },
  'Пермь': { lat: 58.0105, lng: 56.2502 },
  'Воронеж': { lat: 51.6720, lng: 39.1843 },
  'Ростов-на-Дону': { lat: 47.2357, lng: 39.7015 },
  'Краснодар': { lat: 45.0355, lng: 38.9753 },
  'Тюмень': { lat: 57.1531, lng: 65.5343 },
  'Сочи': { lat: 43.5854, lng: 39.7231 },
}

const DEFAULT_CENTER = { lat: 56.8389, lng: 60.6057 } // Ekaterinburg

interface CatalogMapViewProps {
  masters: MasterProfileSummary[]
  userLocation?: { lat: number; lng: number } | null
  cityName: string
  onMasterClick: (id: string, index: number) => void
  isLoading: boolean
  radiusKm?: number
  onRadiusChange?: (km: number) => void
  nearbyActive?: boolean
  /**
   * Fires on map `moveend` with the currently visible bounding box.
   * Parent composes this with `useSearchThisArea` + SearchThisAreaBanner
   * to drive bbox-scoped re-fetches (Yandex-style "Искать в этой области").
   */
  onViewportChange?: (bbox: BBox) => void
  /**
   * Slotted inside the map container (overlay layer). Typical use:
   * `<SearchThisAreaBanner visible={...} onClick={...} />`.
   */
  overlay?: React.ReactNode
  /**
   * Externally-controlled highlight (desktop split view hover-sync). When it
   * matches a pin, that pin renders in its hovered state — same visual as an
   * in-map hover. `null`/undefined leaves the map's own hover state in charge.
   */
  activeMasterId?: string | null
  /**
   * Fires when a pin is hovered/focused (id) or blurred (null), and on pin
   * click (id). The split view uses it to highlight + scroll-to the list card.
   */
  onMasterHover?: (id: string | null) => void
  /**
   * Renders ONLY the map, filling its parent's height (no internal list rail,
   * no mobile bottom card). Used by the page-level split view where the list
   * lives in a sibling column. Default (false) keeps the standalone
   * list+map (desktop) / fullscreen (mobile) layouts unchanged.
   */
  bare?: boolean
}

const RADIUS_OPTIONS = [1, 3, 5, 10] as const

export function CatalogMapView({
  masters,
  userLocation,
  cityName,
  onMasterClick,
  isLoading,
  radiusKm,
  onRadiusChange,
  nearbyActive,
  onViewportChange,
  overlay,
  activeMasterId,
  onMasterHover,
  bare,
}: CatalogMapViewProps) {
  const router = useRouter()
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const mapRef = useRef<MapRef | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [hoveredId, setHoveredId] = useState<string | null>(null)

  // Viewport tracked for cluster computation. We seed with city center
  // + initial zoom so the first render has clusters ready; subsequent
  // `onMove` updates bump this. Kept in state so React re-clusters on
  // every pan/zoom (cheap — 500 points * 1ms per getClusters call).
  const [viewport, setViewport] = useState<{ bbox: BBox; zoom: number } | null>(null)
  // F107: rAF coalescer for high-frequency `onMove` events (see handler).
  const pendingViewportRef = useRef<{ bbox: BBox; zoom: number } | null>(null)
  const rafRef = useRef<number | null>(null)

  // Masters with coordinates (type guard narrows to GeoMaster)
  const geoMasters = useMemo(
    () => masters.filter((m): m is GeoMaster => m.latitude != null && m.longitude != null),
    [masters],
  )

  const noGeoCount = masters.length - geoMasters.length

  // Selected master data (GeoMaster guarantees lat/lng)
  const selectedMaster: GeoMaster | null = useMemo(
    () => geoMasters.find((m) => m.id === selectedId) ?? null,
    [geoMasters, selectedId],
  )

  // Clusterer rebuilt only when the set of geoMasters changes — not on
  // every pan/zoom. `getClusters(bbox, zoom)` is the cheap per-render
  // call.
  const clusterer = useMemo(
    () =>
      createClusterer<GeoMaster>(
        geoMasters.map<ClusterablePoint<GeoMaster>>((m) => ({
          id: m.id,
          lat: m.latitude,
          lng: m.longitude,
          payload: m,
        })),
        { minClusterSize: 2 },
      ),
    [geoMasters],
  )

  // At zoom >= 14 we never cluster — the user has zoomed in far enough
  // that individual pins are manageable. Below 14 we let the clusterer
  // decide per-cell.
  const INDIVIDUAL_ZOOM = 14

  const clusterEntries = useMemo(() => {
    if (!viewport) return null
    if (viewport.zoom >= INDIVIDUAL_ZOOM) return null
    return clusterer.getClusters(viewport.bbox, viewport.zoom)
  }, [clusterer, viewport])

  const handleClusterExpand = useCallback((lat: number, lng: number, expansionZoom: number) => {
    const map = mapRef.current
    if (!map) return
    map.easeTo({
      center: [lng, lat],
      zoom: Math.max(expansionZoom, (map.getZoom?.() ?? 12) + 1),
      duration: 300,
    })
  }, [])

  // Map center: user location > city center > default
  const mapCenter = useMemo(() => {
    if (userLocation) return userLocation
    return CITY_CENTERS[cityName] ?? DEFAULT_CENTER
  }, [userLocation, cityName])

  // Min price formatter
  const getMinPriceLabel = useCallback((master: MasterProfileSummary) => {
    const min = master.services
      .filter((s) => s.active)
      .reduce((acc, s) => Math.min(acc, s.price), Infinity)
    return isFinite(min) ? `от ${min.toLocaleString('ru-RU')} ₽` : ''
  }, [])

  const handlePinClick = useCallback((id: string) => {
    setSelectedId((prev) => (prev === id ? null : id))
  }, [])

  const handleBook = useCallback((id: string) => {
    const master = geoMasters.find((m) => m.id === id)
    router.push(`/masters/${encodeURIComponent(master?.slug || id)}`)
  }, [router, geoMasters])

  const handleNavigate = useCallback((id: string) => {
    const master = geoMasters.find((m) => m.id === id)
    router.push(`/masters/${encodeURIComponent(master?.slug || id)}`)
  }, [router, geoMasters])

  // Empty state
  if (!isLoading && geoMasters.length === 0) {
    return (
      <div className={cn('flex flex-col items-center justify-center rounded-2xl border border-border-rest bg-surface-tinted/50 text-center', bare ? 'h-full min-h-[60vh]' : 'h-[60vh]')}>
        <MapPin size={32} className="mb-3 text-muted-foreground/40" />
        <p className="text-[14px] font-medium text-foreground">
          {masters.length === 0
            ? 'В этом районе пока нет мастеров'
            : 'Мастера в этом городе пока не указали адрес'}
        </p>
        <p className="mt-1 text-[13px] text-muted-foreground">
          {masters.length === 0
            ? 'Попробуйте расширить поиск или сбросить фильтры'
            : `${masters.length} ${masters.length === 1 ? 'мастер' : 'мастеров'} без указания адреса`}
        </p>
      </div>
    )
  }

  const mapElement = (
    <Map
      key={cityName}
      ref={mapRef}
      initialViewState={{
        longitude: mapCenter.lng,
        latitude: mapCenter.lat,
        zoom: userLocation ? 13 : 12,
      }}
      style={{ width: '100%', height: '100%' }}
      mapStyle={MAP_STYLE_URL}
      attributionControl={false}
      touchPitch={false}
      pitchWithRotate={false}
      // On mobile the map is an inline block inside a scrolling page; without
      // cooperative gestures a one-finger drag is captured by the map and the
      // page can't be scrolled past it. Requiring two fingers frees one-finger
      // page scroll. Desktop (split view) keeps direct drag — no scroll conflict.
      cooperativeGestures={!isDesktop}
      locale={{
        'CooperativeGesturesHandler.MobileHelpText': 'Проведите по карте двумя пальцами',
        'CooperativeGesturesHandler.WindowsHelpText': 'Используйте Ctrl + прокрутку для масштабирования',
        'CooperativeGesturesHandler.MacHelpText': 'Используйте ⌘ + прокрутку для масштабирования',
      }}
      onClick={() => setSelectedId(null)}
      onMove={(e) => {
        // F107: maplibre fires `move` dozens of times per second during
        // inertial scroll; setting viewport unbatched re-runs the cluster
        // memo on every frame. Collapse via requestAnimationFrame so the
        // re-cluster runs at most once per ~16ms instead of per-event.
        const bounds = e.target.getBounds()
        const next = {
          bbox: {
            minLat: bounds.getSouth(),
            minLng: bounds.getWest(),
            maxLat: bounds.getNorth(),
            maxLng: bounds.getEast(),
          },
          zoom: e.target.getZoom(),
        }
        pendingViewportRef.current = next
        if (rafRef.current == null) {
          rafRef.current = window.requestAnimationFrame(() => {
            rafRef.current = null
            const flushed = pendingViewportRef.current
            if (flushed) {
              pendingViewportRef.current = null
              setViewport(flushed)
            }
          })
        }
      }}
      onMoveEnd={(e) => {
        if (!onViewportChange) return
        // react-map-gl forwards the maplibre event; .target is the Map.
        const bounds = e.target.getBounds()
        onViewportChange({
          minLat: bounds.getSouth(),
          minLng: bounds.getWest(),
          maxLat: bounds.getNorth(),
          maxLng: bounds.getEast(),
        })
      }}
    >
      <NavigationControl position="top-right" showCompass={false} />

      {/* Radius chips (when geolocation active). Suppressed in `bare` mode: the
          desktop split view renders its own RadiusFilterChips row above the list,
          so showing the in-map overlay too would be a duplicate control. */}
      {nearbyActive && onRadiusChange && !bare && (
        <div className="absolute left-3 top-3 z-10 flex gap-1.5">
          {RADIUS_OPTIONS.map((r) => (
            <button
              key={r}
              onClick={() => onRadiusChange(r)}
              className={cn(
                'rounded-full px-3 py-1.5 text-[12px] font-semibold shadow-md transition-all',
                (radiusKm ?? 10) === r
                  ? 'bg-primary text-white'
                  : 'bg-card text-foreground border border-border-rest hover:bg-surface-tinted',
              )}
            >
              {r} км
            </button>
          ))}
        </div>
      )}

      {/* Cluster pins — Yandex-style circles with count, rendered when
          zoomed out. Tapping expands the cluster. Renders *instead* of
          individual pins so the map never ships both for the same point. */}
      {clusterEntries?.filter((e) => e.kind === 'CLUSTER').map((cluster) => {
        if (cluster.kind !== 'CLUSTER') return null
        return (
          <Marker
            key={cluster.id}
            longitude={cluster.center.lng}
            latitude={cluster.center.lat}
            anchor="center"
            onClick={(e) => {
              e.originalEvent.stopPropagation()
              handleClusterExpand(cluster.center.lat, cluster.center.lng, cluster.expansionZoom)
            }}
          >
            <button
              type="button"
              aria-label={`Группа из ${cluster.count} мастеров — нажмите, чтобы развернуть`}
              onClick={(e) => {
                e.stopPropagation()
                handleClusterExpand(cluster.center.lat, cluster.center.lng, cluster.expansionZoom)
              }}
              className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-primary bg-white text-[13px] font-bold text-primary shadow-lg transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              {cluster.count}
            </button>
          </Marker>
        )
      })}

      {/* Individual pins — rendered at zoom >= 14 (cluster null) OR
          for cluster entries that stayed singular in their cell. */}
      {(clusterEntries === null
        ? geoMasters
        : clusterEntries.flatMap((e) => (e.kind === 'INDIVIDUAL' ? [e.point.payload] : []))
      ).map((master) => {
        const isSelected = master.id === selectedId
        // Highlight on in-map hover OR the externally-controlled split-view id.
        const isHovered = master.id === hoveredId || master.id === activeMasterId
        const label = getMinPriceLabel(master)
        // Wave 11a — split always returns at least one element.
        const priceLabel = label || master.displayName.split(' ')[0]!
        const ariaLabel = [
          master.displayName,
          master.averageRating != null ? `рейтинг ${master.averageRating.toFixed(1)}` : null,
          label,
          master.distanceKm != null
            ? `${master.distanceKm < 1 ? `${Math.round(master.distanceKm * 1000)} м` : `${master.distanceKm.toFixed(1)} км`}`
            : null,
        ]
          .filter(Boolean)
          .join(', ')
        return (
          <Marker
            key={master.id}
            longitude={master.longitude}
            latitude={master.latitude}
            anchor="bottom"
            onClick={(e) => {
              e.originalEvent.stopPropagation()
              handlePinClick(master.id)
              // Pin click → let the split view scroll its list card into view.
              onMasterHover?.(master.id)
            }}
          >
            <div
              role="button"
              tabIndex={0}
              aria-label={ariaLabel}
              aria-pressed={isSelected}
              onMouseEnter={() => { setHoveredId(master.id); onMasterHover?.(master.id) }}
              onMouseLeave={() => { setHoveredId(null); onMasterHover?.(null) }}
              onFocus={() => { setHoveredId(master.id); onMasterHover?.(master.id) }}
              onBlur={() => { setHoveredId(null); onMasterHover?.(null) }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  handlePinClick(master.id)
                }
              }}
              className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 rounded-full"
            >
              <PricePillPin
                label={priceLabel}
                isSelected={isSelected}
                isHovered={isHovered}
              />
            </div>
          </Marker>
        )
      })}

      {/* Popup card */}
      {selectedMaster && (
        <Popup
          longitude={selectedMaster.longitude!}
          latitude={selectedMaster.latitude!}
          anchor="bottom"
          offset={[0, -45]}
          closeOnClick={false}
          onClose={() => setSelectedId(null)}
          className="qleex-map-popup"
          maxWidth="300px"
        >
          <MapPopupCard
            master={selectedMaster}
            onBook={handleBook}
            onNavigate={handleNavigate}
          />
        </Popup>
      )}
    </Map>
  )

  // Desktop: split view (list + map)
  const mapRegionLabel = `Карта мастеров: ${geoMasters.length} ${
    geoMasters.length === 1 ? 'мастер' : 'мастеров'
  } на карте`

  // Bare: just the map, filling the parent (page-level split view owns the list
  // column + the sticky positioning). No internal list rail, no mobile card.
  if (bare) {
    return (
      <div
        role="region"
        aria-label={mapRegionLabel}
        className="relative h-full w-full overflow-hidden rounded-2xl border border-border-rest"
      >
        {mapElement}
        {overlay}
      </div>
    )
  }

  if (isDesktop) {
    return (
      <div className="flex gap-6" style={{ height: 'calc(100dvh - 280px)', minHeight: 500 }}>
        {/* Left: scrollable list — 320 px on tablets (768-1023 px) so the map
            keeps >= 400 px, 400 px on desktop for richer card detail. */}
        <div className="w-[320px] lg:w-[400px] shrink-0 overflow-y-auto pr-2" style={{ scrollbarGutter: 'stable' }}>
          <div className="space-y-4">
            {masters.map((master, i) => (
              // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events
              <div
                key={master.id}
                onClick={() => onMasterClick(master.id, i)}
                onMouseEnter={() => setHoveredId(master.id)}
                onMouseLeave={() => setHoveredId(null)}
                className={cn(
                  'transition-all duration-150',
                  hoveredId === master.id && 'ring-2 ring-primary/20 rounded-2xl',
                  selectedId === master.id && 'ring-2 ring-primary rounded-2xl',
                )}
              >
                <MasterCard master={master} index={i} compact linkSource="search" />
              </div>
            ))}
          </div>

          {noGeoCount > 0 && (
            <p className="mt-4 text-center text-[12px] text-muted-foreground">
              Ещё {noGeoCount} {noGeoCount === 1 ? 'мастер' : 'мастеров'} без указания адреса
            </p>
          )}
        </div>

        {/* Right: map */}
        <div
          role="region"
          aria-label={mapRegionLabel}
          className="relative flex-1 overflow-hidden rounded-2xl border border-border-rest"
        >
          {mapElement}
          {overlay}
        </div>
      </div>
    )
  }

  // Mobile: fullscreen map with bottom card on selection
  return (
    <div className="relative" style={{ height: 'calc(100dvh - 200px)', minHeight: 400 }}>
      <div
        role="region"
        aria-label={mapRegionLabel}
        className="relative h-full overflow-hidden rounded-2xl border border-border-rest"
      >
        {mapElement}
        {overlay}
      </div>

      {/* Mobile: compact card slides up on pin tap */}
      {selectedMaster && (
        <div className="absolute inset-x-3 bottom-[calc(0.75rem+var(--sai-bottom))] z-20 motion-safe:animate-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-200">
          <button
            type="button"
            onClick={() => handleNavigate(selectedMaster.id)}
            className="flex w-full items-center gap-3 rounded-2xl border border-border-rest bg-card p-3 shadow-xl"
          >
            {/* Thumbnail */}
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-surface-tinted">
              {selectedMaster.avatarUrl ? (
                // F101: 64×64 thumbnail in popup card; explicit dims for AVIF/WebP delivery.
                <Image src={selectedMaster.avatarUrl} alt="" width={64} height={64} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[14px] font-bold text-primary/60">
                  {selectedMaster.displayName.split(' ').map(w => w[0]).slice(0, 2).join('')}
                </div>
              )}
            </div>
            {/* Info */}
            <div className="flex-1 text-left">
              <p className="text-[14px] font-semibold text-foreground">{selectedMaster.displayName}</p>
              <div className="mt-0.5 flex items-center gap-2 text-[12px] text-muted-foreground">
                {selectedMaster.averageRating != null && (
                  <span className="flex items-center gap-0.5">
                    <span className="text-accent">★</span> {selectedMaster.averageRating.toFixed(1)}
                  </span>
                )}
                {selectedMaster.distanceKm != null && (
                  <span className="flex items-center gap-0.5">
                    <MapPin size={10} />
                    {selectedMaster.distanceKm < 1
                      ? `${Math.round(selectedMaster.distanceKm * 1000)} м`
                      : `${selectedMaster.distanceKm.toFixed(1)} км`}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[12px] font-semibold text-foreground">
                {(() => {
                  const min = selectedMaster.services.filter(s => s.active).reduce((a, s) => Math.min(a, s.price), Infinity)
                  return isFinite(min) ? `от ${min.toLocaleString('ru-RU')} ₽` : ''
                })()}
              </p>
            </div>
            {/* Chevron */}
            <svg width="16" height="16" viewBox="0 0 16 16" className="shrink-0 text-muted-foreground">
              <path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      )}

      {noGeoCount > 0 && !selectedMaster && (
        <div className="absolute inset-x-3 bottom-[calc(0.75rem+var(--sai-bottom))] z-10 rounded-xl bg-white/90 px-3 py-2 text-center text-[12px] text-muted-foreground shadow-sm backdrop-blur">
          Ещё {noGeoCount} {noGeoCount === 1 ? 'мастер' : 'мастеров'} без указания адреса
        </div>
      )}
    </div>
  )
}
