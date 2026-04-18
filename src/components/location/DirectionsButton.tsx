'use client'

import { useState, useCallback } from 'react'
import { Navigation2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { LatLng } from '@/lib/location/types'
import type { LocationContext } from '@/lib/location/analytics'
import { trackDirectionsOpened } from '@/lib/location/analytics'
import { RouteChoiceSheet, getPreferredRouteProvider } from './RouteChoiceSheet'

interface DirectionsButtonProps {
  destination: LatLng | null | undefined
  displayAddress?: string
  context: LocationContext
  entityType: 'master' | 'salon' | 'saved_address'
  entityId?: string
  /** If false, button is rendered disabled with a tooltip. Usually bound
   *  to Location.isRouteSafeToOpen. */
  enabled?: boolean
  className?: string
  label?: string
  variant?: 'default' | 'compact'
}

const PROVIDER_URLS: Record<string, (d: LatLng, addr?: string) => string> = {
  yandex_maps: (d) => `https://yandex.ru/maps/?rtext=~${d.lat}%2C${d.lng}&rtt=auto`,
  yandex_go: (d) => `yandextaxi://route?end-lat=${d.lat}&end-lon=${d.lng}`,
  two_gis: (d) => `https://2gis.ru/routeSearch/rsType/car/to/${d.lng},${d.lat}`,
  apple_maps: (d, addr) => `https://maps.apple.com/?daddr=${d.lat},${d.lng}${addr ? `&q=${encodeURIComponent(addr)}` : ''}`,
  google_maps: (d) => `https://www.google.com/maps/dir/?api=1&destination=${d.lat},${d.lng}`,
}

/**
 * "Маршрут" button. First tap opens RouteChoiceSheet so the user can
 * pick a provider; the choice persists in localStorage. Subsequent taps
 * open directly in the preferred provider.
 */
export function DirectionsButton({
  destination,
  displayAddress,
  context,
  entityType,
  entityId,
  enabled = true,
  className,
  label = 'Маршрут',
  variant = 'default',
}: DirectionsButtonProps) {
  const [sheetOpen, setSheetOpen] = useState(false)
  const isUsable = enabled && !!destination

  const handleClick = useCallback(() => {
    if (!destination) return
    const pref = getPreferredRouteProvider()
    const builder = pref ? PROVIDER_URLS[pref] : null
    if (pref && builder) {
      const url = builder(destination, displayAddress)
      trackDirectionsOpened({ provider: pref, context, entityType, entityId })
      if (typeof window !== 'undefined') {
        window.open(url, '_blank', 'noopener,noreferrer')
      }
      return
    }
    setSheetOpen(true)
  }, [destination, displayAddress, context, entityType, entityId])

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={!isUsable}
        title={!isUsable ? 'Адрес появится после подтверждения записи' : undefined}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border border-border-interactive bg-white font-medium transition-colors',
          variant === 'compact' ? 'px-3 py-1.5 text-[12px]' : 'px-4 py-2 text-[13px]',
          isUsable
            ? 'text-foreground hover:border-border-focus hover:bg-surface-tinted'
            : 'cursor-not-allowed text-text-muted opacity-60',
          className,
        )}
      >
        <Navigation2 size={variant === 'compact' ? 12 : 14} />
        {label}
      </button>
      {destination && (
        <RouteChoiceSheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          destination={destination}
          displayAddress={displayAddress}
          context={context}
          entityType={entityType}
          entityId={entityId}
        />
      )}
    </>
  )
}
