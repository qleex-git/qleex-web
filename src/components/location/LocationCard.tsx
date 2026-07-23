'use client'

import { cn } from '@/lib/utils'
import { Card } from '@/components/ui/card'
import { MapPin, Copy, Check, AlertTriangle } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import type { ArrivalReadiness, DegradedMode, Location } from '@/lib/location/types'
import type { LocationContext } from '@/lib/location/analytics'
import { describeDegraded } from '@/lib/location/degraded-mode'
import { MapThumbnail } from './MapThumbnail'
import { PrecisionBadge } from './PrecisionBadge'
import { DirectionsButton } from './DirectionsButton'
import { ArrivalReadinessBadge } from './ArrivalReadinessBadge'

interface LocationCardProps {
  location: Location | null | undefined
  context: LocationContext
  entityType: 'master' | 'salon' | 'saved_address'
  entityId?: string
  /** If false, hide the thumbnail and render just text + precision chip. */
  showMap?: boolean
  /** Compact layout for booking detail sheet / list rows. */
  compact?: boolean
  /** Optional pre-computed arrival readiness. Caller derives via
   *  `readinessForLocation(location, viewerIsOwnerOrStaff)` when it has
   *  the viewer context. If omitted, the badge is hidden. */
  arrivalReadiness?: ArrivalReadiness
  /** First-class failure mode — when present, the card renders a
   *  graceful fallback (no silent blank thumb). Derive via
   *  `detectDegradedMode(...)` from `@/lib/location/degraded-mode`. */
  degradedMode?: DegradedMode | null
  className?: string
  /** Extra content slot (e.g., arrival notes accordion) — renders below
   *  the address, above the action row. */
  children?: React.ReactNode
}

/**
 * Unified "where is this?" display. Used on master profile, salon page,
 * booking detail, home "рядом с вами" card. Obeys `Location.precisionLevel`
 * automatically — no caller ever has to decide whether to show exact
 * coordinates.
 */
export function LocationCard({
  location,
  context,
  entityType,
  entityId,
  showMap = true,
  compact = false,
  arrivalReadiness,
  degradedMode = null,
  className,
  children,
}: LocationCardProps) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    if (!location?.displayAddress) return
    // Only claim success once the write actually resolves — on insecure
    // contexts / permission denial / unsupported browsers the copy rejects
    // and we must not tell the user it worked.
    try {
      await navigator.clipboard.writeText(location.displayAddress)
      setCopied(true)
      toast.success('Адрес скопирован')
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Не удалось скопировать адрес')
    }
  }

  if (!location) {
    return (
      <div
        className={cn(
          'flex items-center gap-2 rounded-2xl border border-border-rest bg-surface-tinted/50 p-3 text-sm text-text-muted',
          className,
        )}
      >
        <MapPin size={14} />
        <span>Адрес не указан</span>
      </div>
    )
  }

  const hasCoords = location.lat != null && location.lng != null
  // Landmark-first display: when the stored address is missing OR the
  // viewer only sees a GENERALIZED projection, the landmark text carries
  // most of the useful information. Prefer it as the primary line in
  // AREA + no-address cases so the card never ships "undefined"-like text.
  const displayText =
    !location.displayAddress && location.landmarkFallback
      ? location.landmarkFallback
      : location.precisionLevel === 'AREA' && location.landmarkFallback
        ? location.landmarkFallback
        : location.displayAddress || location.landmarkFallback || 'Адрес скрыт до подтверждения'

  const isTilesFailed = degradedMode?.kind === 'TILES_FAILED'
  const showThumbnail = showMap && hasCoords && !isTilesFailed

  return (
    <Card
      variant="flat"
      padding="none"
      className={cn(
        'overflow-hidden',
        compact ? 'p-3' : 'p-4',
        className,
      )}
    >
      {showThumbnail && (
        <MapThumbnail
          center={{ lat: location.lat!, lng: location.lng! }}
          precisionLevel={location.precisionLevel}
          className={cn('mb-3', compact ? 'h-32' : 'h-44')}
        />
      )}

      {degradedMode && (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            'mb-3 flex items-start gap-2 rounded-xl border border-state-warning/30 bg-state-warning/10 px-3 py-2 text-xs text-state-warning',
          )}
        >
          <AlertTriangle size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span className="flex-1 leading-relaxed">{describeDegraded(degradedMode)}</span>
        </div>
      )}

      <div className="flex items-start gap-2">
        <MapPin size={16} className="mt-0.5 shrink-0 text-text-muted" />
        <div className="min-w-0 flex-1">
          <p className={cn('break-words font-medium text-foreground', compact ? 'text-sm' : 'text-sm')}>
            {displayText}
          </p>
          {location.shortAddress && !displayText.includes(location.shortAddress) && (
            <p className="mt-0.5 text-xs text-text-muted">{location.shortAddress}</p>
          )}
          {location.landmarkFallback && location.precisionLevel !== 'AREA' && (
            <p className="mt-0.5 text-xs text-text-muted">{location.landmarkFallback}</p>
          )}
          {/* NONE precision means "no map point" — not "no address". When an
              address IS shown above, the «Адрес не указан» chip is both wrong
              and contradictory, so suppress it. The row only renders when it
              has something meaningful to say. */}
          {(location.precisionLevel !== 'NONE' || arrivalReadiness) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {location.precisionLevel !== 'NONE' && (
                <PrecisionBadge level={location.precisionLevel} compact />
              )}
              {arrivalReadiness && <ArrivalReadinessBadge state={arrivalReadiness} compact />}
            </div>
          )}
        </div>
      </div>

      {children && <div className="mt-3">{children}</div>}

      <div className={cn('mt-3 flex flex-wrap items-center gap-2', compact && 'mt-2')}>
        <DirectionsButton
          destination={hasCoords ? { lat: location.lat!, lng: location.lng! } : null}
          displayAddress={location.displayAddress}
          context={context}
          entityType={entityType}
          entityId={entityId}
          enabled={location.isRouteSafeToOpen}
          variant={compact ? 'compact' : 'default'}
        />
        <button
          type="button"
          onClick={handleCopy}
          className={cn(
            'inline-flex min-h-[var(--tap)] items-center gap-1.5 rounded-full border border-border-interactive bg-card font-medium text-foreground transition-colors hover:border-border-focus hover:bg-surface-tinted',
            compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm',
          )}
          aria-label="Скопировать адрес"
        >
          {copied ? <Check size={compact ? 12 : 14} /> : <Copy size={compact ? 12 : 14} />}
          {copied ? 'Скопировано' : 'Скопировать'}
        </button>
      </div>
    </Card>
  )
}
