'use client'

import { useCallback } from 'react'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import type { LatLng } from '@/lib/location/types'
import { trackDirectionsOpened, type LocationContext, type RouteProvider } from '@/lib/location/analytics'
import { Navigation2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface RouteChoiceSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  destination: LatLng
  displayAddress?: string
  context: LocationContext
  entityType: 'master' | 'salon' | 'saved_address'
  entityId?: string
}

interface Provider {
  id: RouteProvider
  label: string
  /** Whether to show this option on the given platform. */
  visibleOn: (p: Platform) => boolean
  buildUrl: (dst: LatLng, address?: string) => string
  emoji?: string
}

type Platform = 'ios' | 'android' | 'desktop'

const PREF_KEY = 'qleex_preferred_map_provider'

function detectPlatform(): Platform {
  if (typeof navigator === 'undefined') return 'desktop'
  const ua = navigator.userAgent
  if (/iPhone|iPad|iPod/.test(ua)) return 'ios'
  if (/Android/.test(ua)) return 'android'
  return 'desktop'
}

const PROVIDERS: Provider[] = [
  {
    id: 'yandex_maps',
    label: 'Яндекс Карты',
    emoji: '🗺️',
    visibleOn: () => true,
    buildUrl: (d) =>
      `https://yandex.ru/maps/?rtext=~${d.lat}%2C${d.lng}&rtt=auto`,
  },
  {
    id: 'yandex_go',
    label: 'Яндекс Go',
    emoji: '🚕',
    visibleOn: (p) => p === 'ios' || p === 'android',
    buildUrl: (d) => `yandextaxi://route?end-lat=${d.lat}&end-lon=${d.lng}`,
  },
  {
    id: 'two_gis',
    label: '2ГИС',
    emoji: '📍',
    visibleOn: () => true,
    buildUrl: (d) =>
      `https://2gis.ru/routeSearch/rsType/car/to/${d.lng},${d.lat}`,
  },
  {
    id: 'apple_maps',
    label: 'Apple Maps',
    visibleOn: (p) => p === 'ios' || p === 'desktop',
    buildUrl: (d, addr) =>
      `https://maps.apple.com/?daddr=${d.lat},${d.lng}${addr ? `&q=${encodeURIComponent(addr)}` : ''}`,
  },
  {
    id: 'google_maps',
    label: 'Google Maps',
    visibleOn: () => true,
    buildUrl: (d) =>
      `https://www.google.com/maps/dir/?api=1&destination=${d.lat},${d.lng}`,
  },
]

export function RouteChoiceSheet({
  open,
  onOpenChange,
  destination,
  displayAddress,
  context,
  entityType,
  entityId,
}: RouteChoiceSheetProps) {
  const platform = detectPlatform()
  const visible = PROVIDERS.filter((p) => p.visibleOn(platform))

  const openProvider = useCallback(
    (provider: Provider, rememberChoice: boolean) => {
      const url = provider.buildUrl(destination, displayAddress)
      trackDirectionsOpened({ provider: provider.id, context, entityType, entityId })
      if (rememberChoice && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(PREF_KEY, provider.id)
        } catch {
          /* ignore */
        }
      }
      if (typeof window !== 'undefined') {
        window.open(url, '_blank', 'noopener,noreferrer')
      }
      onOpenChange(false)
    },
    [destination, displayAddress, context, entityType, entityId, onOpenChange],
  )

  return (
    <ResponsiveSheet open={open} onOpenChange={onOpenChange} title="Как добраться" context="directions">
      <div className="space-y-2 py-2">
        {visible.map((provider) => (
          <button
            key={provider.id}
            onClick={() => openProvider(provider, false)}
            className={cn(
              'flex w-full items-center gap-3 rounded-xl border border-border-rest bg-white px-4 py-3 text-left transition-colors',
              'hover:bg-surface-tinted active:scale-[0.99]',
            )}
          >
            <span className="text-[20px]" aria-hidden>
              {provider.emoji ?? '🧭'}
            </span>
            <span className="flex-1 text-[14px] font-medium text-foreground">{provider.label}</span>
            <Navigation2 size={14} className="text-text-muted" />
          </button>
        ))}
        <button
          onClick={() => visible[0] && openProvider(visible[0], true)}
          className="mt-1 w-full text-[12px] text-text-muted underline underline-offset-2"
        >
          Всегда использовать {visible[0]?.label}
        </button>
      </div>
    </ResponsiveSheet>
  )
}

/** Read persisted preference; null if user hasn't chosen a default yet. */
export function getPreferredRouteProvider(): RouteProvider | null {
  if (typeof window === 'undefined') return null
  try {
    const v = window.localStorage.getItem(PREF_KEY)
    return (v as RouteProvider) || null
  } catch {
    return null
  }
}

/** Clear persisted preference (e.g., from client profile settings). */
export function clearPreferredRouteProvider(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(PREF_KEY)
  } catch {
    /* ignore */
  }
}
