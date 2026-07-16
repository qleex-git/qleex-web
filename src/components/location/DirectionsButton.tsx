'use client'

import { useState, useCallback } from 'react'
import { Navigation2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { LatLng } from '@/lib/location/types'
import type { LocationContext } from '@/lib/location/analytics'
import { trackDirectionsOpened } from '@/lib/location/analytics'
import { buildRouteUrl } from '@/lib/location/route-links'
import { isRouteAddressFallbackEnabled } from '@/lib/features'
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
  // Address-only routing (flag-gated): a typed address with no coords can still
  // open a route via the provider's free-text search.
  const addressOnly = isRouteAddressFallbackEnabled() && !destination && !!displayAddress
  const isUsable = enabled && (!!destination || addressOnly)

  const handleClick = useCallback(() => {
    if (!destination && !addressOnly) return
    const pref = getPreferredRouteProvider()
    // Quick-open the remembered provider (origin = device-current, car mode).
    // With no coords, the address branch of the builder is used; if the
    // remembered provider can't route by address (e.g. taxi) the builder
    // returns null and we fall through to the chooser sheet.
    const url = pref ? buildRouteUrl(pref, { dst: destination, address: displayAddress }) : null
    if (pref && url) {
      trackDirectionsOpened({ provider: pref, context, entityType, entityId })
      if (typeof window !== 'undefined') {
        window.open(url, '_blank', 'noopener,noreferrer')
      }
      return
    }
    setSheetOpen(true)
  }, [destination, addressOnly, displayAddress, context, entityType, entityId])

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={!isUsable}
        title={
          !isUsable
            ? enabled
              ? 'Адрес не указан'
              : 'Адрес появится после подтверждения записи'
            : undefined
        }
        className={cn(
          'inline-flex min-h-[var(--tap)] items-center gap-1.5 rounded-full border border-border-interactive bg-card font-medium transition-colors',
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
      {(destination || addressOnly) && (
        <RouteChoiceSheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          destination={destination ?? null}
          displayAddress={displayAddress}
          context={context}
          entityType={entityType}
          entityId={entityId}
        />
      )}
    </>
  )
}
