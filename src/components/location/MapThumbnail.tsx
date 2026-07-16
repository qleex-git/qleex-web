'use client'

import { useState, useRef, useEffect } from 'react'
import { cn } from '@/lib/utils'
import { LazyMapView } from '@/components/shared/LazyMapView'
import { SinglePin } from '@/components/shared/QleexMapPin'
import type { LatLng, PrecisionLevel } from '@/lib/location/types'
import { MapPin } from 'lucide-react'

interface MapThumbnailProps {
  /** Center the thumbnail on these coordinates. If `precisionLevel` is
   *  GENERALIZED, the map renders a fuzzy circle instead of a pin. */
  center: LatLng
  precisionLevel: PrecisionLevel
  /** Optional zoom override; sensible defaults per precision level. */
  zoom?: number
  /** Activate interactive map on tap/focus. Default true. */
  interactive?: boolean
  className?: string
  /** Called when the user upgrades the thumbnail to an interactive map. */
  onActivate?: () => void
}

/**
 * Viewport-observer-gated static map preview. Stays as an SVG-decorated
 * placeholder until the user scrolls it into view + taps, then hydrates
 * into the full interactive LazyMapView. This is the default display for
 * LocationCard — full maps are heavy and we want the page to stay snappy.
 */
export function MapThumbnail({
  center,
  precisionLevel,
  zoom,
  interactive = true,
  className,
  onActivate,
}: MapThumbnailProps) {
  const [active, setActive] = useState(false)
  const [inView, setInView] = useState(false)
  const divRef = useRef<HTMLDivElement | null>(null)
  const buttonRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    const node = active ? divRef.current : buttonRef.current
    if (!node || inView) return
    const obs = new IntersectionObserver(
      // Wave 11a — IntersectionObserver fires with one entry per observed target.
      ([entry]) => {
        if (entry!.isIntersecting) {
          setInView(true)
          obs.disconnect()
        }
      },
      { rootMargin: '120px' },
    )
    obs.observe(node)
    return () => obs.disconnect()
  }, [inView, active])

  const resolvedZoom = zoom ?? (precisionLevel === 'AREA' ? 12 : precisionLevel === 'GENERALIZED' ? 14 : 15)

  const handleActivate = () => {
    if (!interactive) return
    setActive(true)
    // A tap means the element is on screen — guarantee hydration regardless of
    // observer timing. Without this, tapping before the IntersectionObserver
    // has fired renders the button branch (active && inView === false), so
    // divRef is null, the observer has nothing to watch, and the map stays
    // stuck on the placeholder forever.
    setInView(true)
    onActivate?.()
  }

  if (active && inView) {
    return (
      <div ref={divRef} className={cn('relative overflow-hidden rounded-2xl', className)}>
        <LazyMapView
          center={center}
          zoom={resolvedZoom}
          markers={precisionLevel === 'EXACT' ? [{ id: 'thumbnail', lat: center.lat, lng: center.lng }] : []}
          interactive
        />
        {precisionLevel === 'GENERALIZED' && (
          // Fuzzy circle overlay (CSS only to avoid re-render churn)
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <div className="h-28 w-28 rounded-full bg-primary/20 blur-sm" />
          </div>
        )}
      </div>
    )
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={handleActivate}
      disabled={!interactive}
      className={cn(
        'group relative block w-full overflow-hidden rounded-2xl bg-surface-tinted text-left',
        interactive && 'cursor-pointer transition-transform active:scale-[0.99]',
        className,
      )}
      aria-label={interactive ? 'Открыть карту' : 'Карта'}
    >
      <div className="flex h-full min-h-[120px] w-full items-center justify-center">
        <div className="flex flex-col items-center gap-2 text-text-muted">
          {precisionLevel === 'GENERALIZED' ? (
            <>
              <div className="h-12 w-12 rounded-full bg-primary/15" />
              <span className="text-[11px]">Примерный район</span>
            </>
          ) : precisionLevel === 'AREA' ? (
            <>
              <MapPin size={20} className="opacity-50" />
              <span className="text-[11px]">Район на карте</span>
            </>
          ) : (
            <>
              <SinglePin />
              <span className="text-[11px]">Открыть карту</span>
            </>
          )}
        </div>
      </div>
    </button>
  )
}
