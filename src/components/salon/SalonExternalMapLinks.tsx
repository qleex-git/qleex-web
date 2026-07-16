'use client'

import { ExternalLink } from 'lucide-react'
import { cn } from '@/lib/utils'

interface SalonExternalMapLinksProps {
  salonId: string
  className?: string
}

/**
 * Three deep-link buttons to help the salon owner promote their listing
 * on the external Russian map platforms — Yandex Maps, 2GIS, Google Maps.
 *
 * Each link routes through the backend `SalonExternalMapController`
 * (302 redirect) so we get one analytics event per click and the salon
 * name + address stay URL-encoded consistently. Opens in a new tab so
 * the staff doesn't lose their edit session.
 *
 * DIKIDI-funnel pattern: treat external map listings as a booking
 * acquisition surface. The owner copies these links into their promo
 * content ("Мы на Yandex Maps").
 */
export function SalonExternalMapLinks({ salonId, className }: SalonExternalMapLinksProps) {
  const base = `/api/v1/public/salons/${salonId}/open-in`
  return (
    <div
      className={cn('grid grid-cols-1 gap-2 sm:grid-cols-3', className)}
      role="group"
      aria-label="Открыть салон во внешних картах"
    >
      <ProviderLink href={`${base}/yandex`} label="Яндекс Карты" />
      <ProviderLink href={`${base}/2gis`} label="2GIS" />
      <ProviderLink href={`${base}/google`} label="Google Maps" />
    </div>
  )
}

function ProviderLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-[var(--tap)] items-center justify-between gap-2 rounded-xl border border-border-rest bg-card px-3 py-2.5 text-[13px] font-medium text-foreground transition-colors hover:bg-surface-tinted"
    >
      <span>{label}</span>
      <ExternalLink size={14} className="shrink-0 text-text-muted" aria-hidden="true" />
    </a>
  )
}
