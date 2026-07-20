'use client'

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { AlertTriangle, MapPin, Star } from 'lucide-react'
import { cn } from '@/lib/utils'
import { SEGMENT_META } from '@/lib/crm'
import { BADGE_CONFIG, initials, pluralize } from './utils'
import { LocationCard } from '@/components/location/LocationCard'
import { masterFullAddress } from '@/lib/location/master-address'
import { SaveStudioSuggestion } from '@/components/booking/SaveStudioSuggestion'
import type { Location } from '@/lib/location/types'
import type { Booking, ClientSegment } from '@/types/api'

interface BookingInfoSectionProps {
  booking: Booking
  userRole: 'CLIENT' | 'MASTER'
}

export function BookingInfoSection({ booking, userRole }: BookingInfoSectionProps) {
  if (userRole === 'CLIENT' && booking.master) {
    const masterLocation = bookingMasterLocation(booking)
    return (
      <div data-testid="detail-master-section" className="space-y-3">
        <div className="flex items-center gap-3">
          <Avatar className="h-12 w-12 shrink-0">
            {booking.master.avatarUrl && <AvatarImage src={booking.master.avatarUrl} alt={booking.masterName} />}
            <AvatarFallback className="bg-primary/10 text-primary font-semibold">
              {initials(booking.masterName)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p data-testid="detail-master-name" className="font-semibold truncate">{booking.masterName}</p>
              {booking.master.badges?.map((badge) => {
                const cfg = BADGE_CONFIG[badge]
                if (!cfg) return null
                const Icon = cfg.icon
                return (
                  <Badge key={badge} className={cn('rounded-md text-2xs px-1.5 py-0 font-semibold flex items-center gap-0.5', cfg.className)}>
                    <Icon size={10} />
                    {cfg.label}
                  </Badge>
                )
              })}
            </div>
            {booking.master.city && (
              <p data-testid="detail-master-city" className="flex items-center gap-1 text-sm text-text-muted">
                <MapPin size={12} /> {booking.master.city}
              </p>
            )}
          </div>
        </div>

        {masterLocation && (
          <LocationCard
            location={masterLocation}
            context="booking_detail"
            entityType="master"
            entityId={booking.master.id as string | undefined}
            compact
          />
        )}

        <SaveStudioSuggestion
          bookingId={booking.id}
          masterDisplayName={booking.masterName}
          hasAddress={!!booking.master.address}
          status={booking.status}
        />
      </div>
    )
  }

  if (userRole === 'MASTER') {
    return (
      <div data-testid="detail-client-section" className="space-y-2">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10 shrink-0">
              {booking.client?.avatarUrl && <AvatarImage src={booking.client.avatarUrl} alt={booking.client?.name ?? 'Клиент'} />}
              <AvatarFallback className="bg-primary/10 text-primary text-sm font-semibold">
                {initials(booking.client?.name ?? 'К')}
              </AvatarFallback>
            </Avatar>
            <div>
              <p data-testid="detail-client-name" className="font-semibold">
                {booking.client?.name || 'Клиент'}
              </p>
            {!booking.client?.name && (
              <p className="text-xs text-text-muted">ID {booking.clientId.slice(0, 6)}</p>
            )}
            </div>
          </div>
          {booking.client?.riskLevel && booking.client.riskLevel !== 'NONE' && (
            <Badge
              data-testid="risk-level"
              variant={booking.client.riskLevel === 'HIGH' ? 'destructive' : 'secondary'}
              className={cn('text-xs', booking.client.riskLevel === 'MEDIUM' && 'bg-state-warning/10 text-state-warning border-state-warning/20')}
            >
              {booking.client.riskLevel === 'HIGH' ? 'Высокий риск' : 'Есть замечания'}
            </Badge>
          )}
        </div>

        {booking.client && booking.client.completedBookings > 0 && (
          <p data-testid="detail-client-local" className="text-sm text-text-muted">
            У вас: {booking.client.completedBookings} {pluralize(booking.client.completedBookings, 'визит', 'визита', 'визитов')}
          </p>
        )}

        {booking.client?.signals?.includes('trusted_regular') && (
          <Badge data-testid="signal-trusted" className="text-xs bg-state-success/10 text-state-success border-state-success/20">
            Постоянный клиент
          </Badge>
        )}
        {booking.client?.signals?.includes('returning_client') && !booking.client.signals.includes('trusted_regular') && (
          <Badge data-testid="signal-returning" className="text-xs bg-state-info/10 text-state-info border-state-info/20">
            Уже был у вас
          </Badge>
        )}

        {booking.client && (booking.client.recentNoShowCount > 0 || booking.client.lateCancellationCount > 0) && (
          <div data-testid="detail-client-global" className="text-xs text-text-muted rounded-lg bg-surface-tinted px-3 py-2 space-y-0.5">
            <p className="font-medium">На платформе:</p>
            {booking.client.recentNoShowCount > 0 && (
              <p data-testid="stat-no-show">{booking.client.recentNoShowCount} {pluralize(booking.client.recentNoShowCount, 'неявка', 'неявки', 'неявок')} за год</p>
            )}
            {booking.client.lateCancellationCount > 0 && (
              <p data-testid="stat-late-cancel">{booking.client.lateCancellationCount} {pluralize(booking.client.lateCancellationCount, 'поздняя отмена', 'поздние отмены', 'поздних отмен')} за 90 дней</p>
            )}
          </div>
        )}

        {booking.client?.actionHint && (
          <p data-testid="detail-action-hint" className="text-xs text-state-warning font-medium">
            {booking.client.actionHint}
          </p>
        )}

        {booking.client?.alert && (
          <div data-testid="crm-alert" className="flex items-start gap-2 rounded-lg bg-state-warning/10 border border-state-warning/20 px-3 py-2">
            <AlertTriangle size={14} className="text-state-warning mt-0.5 shrink-0" />
            <p className="text-xs text-state-warning">{booking.client.alert}</p>
          </div>
        )}

        {(booking.client?.segment || (booking.client?.tags && booking.client.tags.length > 0)) && (
          <div data-testid="crm-badges" className="flex flex-wrap gap-1">
            {booking.client?.segment && SEGMENT_META[booking.client.segment as ClientSegment] && (
              <Badge data-testid="crm-segment" className={cn('text-2xs px-1.5 py-0 rounded-md', SEGMENT_META[booking.client.segment as ClientSegment].className)}>
                {SEGMENT_META[booking.client.segment as ClientSegment].label}
              </Badge>
            )}
            {booking.client?.tags?.map((tag) => (
              <Badge
                key={tag.id}
                data-testid="crm-tag"
                className="text-2xs px-1.5 py-0 rounded-md"
                style={tag.color ? { backgroundColor: `${tag.color}20`, color: tag.color, borderColor: `${tag.color}40` } : undefined}
              >
                {tag.name}
              </Badge>
            ))}
          </div>
        )}

        {booking.client?.internalRating != null && (
          <div data-testid="crm-rating" className="flex items-center gap-0.5">
            {[1, 2, 3, 4, 5].map((s) => (
              <Star key={s} size={14} className={cn(s <= booking.client!.internalRating! ? 'text-accent fill-accent' : 'text-text-muted/30')} />
            ))}
          </div>
        )}

        {booking.client?.lastVisitNotes && (
          <details data-testid="crm-last-notes" className="text-xs">
            <summary className="text-text-muted cursor-pointer">Прошлый визит</summary>
            <p className="mt-1 text-text-muted italic">&laquo;{booking.client.lastVisitNotes}&raquo;</p>
          </details>
        )}
      </div>
    )
  }

  return null
}

/**
 * Build the `Location` for the master attached to a booking, respecting
 * the backend's Phase 5 address gate.
 *
 * Backend rule (`BookingDto.from` in `com.qleex.bookings.dto`):
 *   * CONFIRMED / CLIENT_ARRIVED / COMPLETED → full address + lat/lng +
 *     accessNotes
 *   * PENDING / CANCELLED / NO_SHOW → all exact fields null, only
 *     landmark/shortAddress (derived from landmark)
 *
 * We trust that gate and just pipe whatever the server sent into the
 * card. When neither address nor landmark is present we return null so
 * the parent skips rendering entirely — never a blank card.
 */
function bookingMasterLocation(booking: Booking): Location | null {
  const m = booking.master
  if (!m) return null
  const hasAddress = typeof m.address === 'string' && m.address.trim().length > 0
  const hasLandmark = typeof m.landmark === 'string' && m.landmark.trim().length > 0
  if (!hasAddress && !hasLandmark) return null

  const accessNotes =
    m.accessNotes && typeof m.accessNotes === 'object'
      ? Object.fromEntries(
          Object.entries(m.accessNotes).filter(([, v]) => typeof v === 'string'),
        )
      : undefined

  return {
    // Canonical «г. {city}, {address}» — keeps the Copy button consistent with
    // the master-profile card (single source of truth). Falls back to landmark
    // when there is no street address.
    displayAddress: masterFullAddress(m) ?? m.landmark ?? '',
    shortAddress: m.shortAddress ?? undefined,
    lat: m.latitude ?? undefined,
    lng: m.longitude ?? undefined,
    precisionLevel: m.precisionLevel ?? (hasAddress ? 'EXACT' : 'AREA'),
    placeLabel: 'MASTER_STUDIO',
    geoSource: 'DADATA',
    accessNotes: Object.keys(accessNotes ?? {}).length > 0 ? accessNotes : undefined,
    landmarkFallback: m.landmark ?? undefined,
    isRouteSafeToOpen: m.latitude != null && m.longitude != null,
    isPubliclyVisible: hasAddress,
  }
}
