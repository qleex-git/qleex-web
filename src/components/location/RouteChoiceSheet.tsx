'use client'

import { useCallback, useMemo, useState, useEffect } from 'react'
import { Navigation2, Car, Bus, Footprints, Landmark, Home, Briefcase, CircleDot } from 'lucide-react'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import type { LatLng } from '@/lib/location/types'
import { trackDirectionsOpened, type LocationContext, type RouteProvider } from '@/lib/location/analytics'
import { useSavedAddresses } from '@/hooks/useSavedAddresses'
import { useUiState, useUpdateUiState, type UiState } from '@/hooks/useUiState'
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

/**
 * Russia-market route-building sheet, Yandex Maps-style.
 *
 * Unlike a "provider chooser", this sheet captures the three variables
 * that actually drive the route URL:
 *   1. FROM  — current location / HOME / WORK / saved (OTHER) / no-origin
 *   2. MODE  — car / public transport / walk / taxi
 *   3. TO    — fixed by the caller (destination prop)
 *
 * Provider is picked last: some providers support all modes (Yandex),
 * some only support car (2GIS rsType/car), some are transport-only
 * (Яндекс Go taxi). We filter provider options by the mode the user
 * chose so the list never offers a broken combination.
 *
 * User preference (mode + provider) persists in localStorage so the
 * next open pre-fills. "FROM" intentionally does NOT persist — users
 * change origin often (home in morning, current in afternoon) and
 * wrong pre-fill is worse than asking again.
 */

type Platform = 'ios' | 'android' | 'desktop'

type TransportMode = 'car' | 'public' | 'walk' | 'taxi'

interface FromOption {
  id: 'current' | 'home' | 'work' | 'none'
  label: string
  icon: typeof Home
  /** lat/lng; null means "use device-current at open time". */
  coords: LatLng | null
  /** Whether the provider can encode this origin; "current" means
   *  Yandex-style "~lat,lng" without prefix, "none" means the provider
   *  picks its own default (destination-only route). */
}

interface Provider {
  id: RouteProvider
  label: string
  visibleOn: (p: Platform) => boolean
  /** Which transport modes this provider supports. */
  supports: (m: TransportMode) => boolean
  /** Build the open URL given mode + optional origin. */
  buildUrl: (args: { dst: LatLng; src: LatLng | null; mode: TransportMode; address?: string }) => string
  emoji?: string
}

// Server-side per-account preferences live in `users.ui_state` via useUiState.
// These local-storage keys are LEGACY (pre-V67); kept here ONLY for one-time
// fallback during the localStorage→server migration window. The cleanup helper
// `clearUserScopedClientState` deletes them on logout. Stop reading them as
// soon as the user has touched their preference in the new system.
const LEGACY_MODE_PREF_KEY = 'qleex_route_mode'
const LEGACY_PROVIDER_PREF_KEY = 'qleex_preferred_map_provider'

function detectPlatform(): Platform {
  if (typeof navigator === 'undefined') return 'desktop'
  const ua = navigator.userAgent
  if (/iPhone|iPad|iPod/.test(ua)) return 'ios'
  if (/Android/.test(ua)) return 'android'
  return 'desktop'
}

/**
 * Yandex Maps route-type codes. When the mode is TAXI we fall through
 * to AUTO — Yandex Maps' web UI doesn't expose a taxi routing type;
 * the dedicated Яндекс Go provider (below) handles that case.
 */
const YANDEX_RTT: Record<TransportMode, string> = {
  car: 'auto',
  public: 'mt',
  walk: 'pd',
  taxi: 'auto',
}

/**
 * 2GIS route-search path segment. 2GIS web only supports car + public +
 * pedestrian; when the user picks taxi we hide the 2GIS entry.
 */
const TWO_GIS_TYPE: Record<TransportMode, string> = {
  car: 'car',
  public: 'bus',
  walk: 'pedestrian',
  taxi: 'car',
}

const PROVIDERS: Provider[] = [
  {
    id: 'yandex_maps',
    label: 'Яндекс Карты',
    emoji: '🗺️',
    visibleOn: () => true,
    supports: () => true,
    buildUrl: ({ dst, src, mode }) => {
      const rtt = YANDEX_RTT[mode]
      // `rtext` accepts `from~to` or just `~to` (means "from current").
      const from = src ? `${src.lat}%2C${src.lng}` : ''
      return `https://yandex.ru/maps/?rtext=${from}~${dst.lat}%2C${dst.lng}&rtt=${rtt}`
    },
  },
  {
    id: 'yandex_go',
    label: 'Яндекс Go',
    emoji: '🚕',
    visibleOn: (p) => p === 'ios' || p === 'android',
    supports: (m) => m === 'taxi' || m === 'car',
    buildUrl: ({ dst, src }) => {
      const fromParams = src ? `&start-lat=${src.lat}&start-lon=${src.lng}` : ''
      return `yandextaxi://route?end-lat=${dst.lat}&end-lon=${dst.lng}${fromParams}`
    },
  },
  {
    id: 'two_gis',
    label: '2ГИС',
    emoji: '📍',
    visibleOn: () => true,
    // 2GIS web does not have a taxi mode; skip it for that selection.
    supports: (m) => m !== 'taxi',
    buildUrl: ({ dst, src, mode }) => {
      const type = TWO_GIS_TYPE[mode]
      // 2GIS expects `from/<lng>,<lat>/to/<lng>,<lat>`; when no origin
      // we give just the destination and let the app ask for the start.
      const prefix = src ? `from/${src.lng},${src.lat}/` : ''
      return `https://2gis.ru/routeSearch/rsType/${type}/${prefix}to/${dst.lng},${dst.lat}`
    },
  },
  {
    id: 'apple_maps',
    label: 'Apple Maps',
    visibleOn: (p) => p === 'ios' || p === 'desktop',
    supports: () => true,
    buildUrl: ({ dst, address }) =>
      `https://maps.apple.com/?daddr=${dst.lat},${dst.lng}${address ? `&q=${encodeURIComponent(address)}` : ''}`,
  },
  {
    id: 'google_maps',
    label: 'Google Maps',
    visibleOn: () => true,
    supports: () => true,
    buildUrl: ({ dst, src, mode }) => {
      const travelmode =
        mode === 'public' ? 'transit' : mode === 'walk' ? 'walking' : 'driving'
      const origin = src ? `&origin=${src.lat},${src.lng}` : ''
      return `https://www.google.com/maps/dir/?api=1&destination=${dst.lat},${dst.lng}${origin}&travelmode=${travelmode}`
    },
  },
]

const MODES: Array<{ id: TransportMode; label: string; icon: typeof Car }> = [
  { id: 'car', label: 'На машине', icon: Car },
  { id: 'public', label: 'Транспорт', icon: Bus },
  { id: 'walk', label: 'Пешком', icon: Footprints },
  { id: 'taxi', label: 'Такси', icon: Landmark },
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
  const saved = useSavedAddresses()
  const uiState = useUiState()
  const updateUiState = useUpdateUiState()

  // Remembered mode: server uiState wins, legacy localStorage as fallback,
  // car as final default. Per-account, not per-device (V67 migration).
  const [mode, setMode] = useState<TransportMode>(
    () => (uiState.preferredRouteMode as TransportMode | undefined) ?? loadMode(),
  )
  // "FROM" defaults to "none" (let the provider pick current) — doesn't
  // persist between opens because the right origin changes with time
  // of day; pre-filling wrong is worse than asking again.
  const [from, setFrom] = useState<FromOption['id']>('none')

  /* eslint-disable react-hooks/set-state-in-effect --
   * Sheet just opened — reset local form state. Deliberate
   * setState-in-effect: the form should be pristine between opens,
   * matching how other Qleex sheets (booking, auth) reset. The `from`
   * selector in particular must reset — morning vs. afternoon users
   * want different origins, and stale state is worse than asking. */
  useEffect(() => {
    if (open) {
      // On open, re-hydrate from server-canonical uiState (it may have changed
      // since mount on another device). Fall back to legacy LS only when the
      // user has no server-side preference yet.
      const serverMode = uiState.preferredRouteMode as TransportMode | undefined
      setMode(serverMode ?? loadMode())
      setFrom('none')
    }
  }, [open, uiState.preferredRouteMode])
  /* eslint-enable react-hooks/set-state-in-effect */

  const home = saved.data?.find((r) => r.label === 'HOME')
  const work = saved.data?.find((r) => r.label === 'WORK')

  const fromOptions = useMemo<FromOption[]>(() => {
    const opts: FromOption[] = [
      { id: 'none', label: 'Откуда — выбрать в приложении', icon: CircleDot, coords: null },
    ]
    if (home) {
      opts.push({
        id: 'home',
        label: home.title ?? 'Дом',
        icon: Home,
        coords: { lat: home.latitude, lng: home.longitude },
      })
    }
    if (work) {
      opts.push({
        id: 'work',
        label: work.title ?? 'Работа',
        icon: Briefcase,
        coords: { lat: work.latitude, lng: work.longitude },
      })
    }
    return opts
  }, [home, work])

  // Wave 11a — fromOptions is constructed upstream with at least one
  // entry (current location fallback); the ?? branch always lands on
  // index 0 which is defined.
  const selectedFrom = fromOptions.find((o) => o.id === from) ?? fromOptions[0]!

  const visible = PROVIDERS.filter((p) => p.visibleOn(platform) && p.supports(mode))

  const openProvider = useCallback(
    (provider: Provider, rememberChoice: boolean) => {
      const url = provider.buildUrl({
        dst: destination,
        src: selectedFrom.coords,
        mode,
        address: displayAddress,
      })
      trackDirectionsOpened({ provider: provider.id, context, entityType, entityId })
      // Persist per-account to ui_state (server-side). Fire-and-forget: if the
      // PATCH fails the optimistic update rolls back, but the user has already
      // navigated away — UX-irrelevant.
      const patch: Partial<UiState> = { preferredRouteMode: mode }
      if (rememberChoice) patch.preferredMapProvider = provider.id
      updateUiState.mutate(patch)
      if (typeof window !== 'undefined') {
        window.open(url, '_blank', 'noopener,noreferrer')
      }
      onOpenChange(false)
    },
    [destination, displayAddress, selectedFrom, mode, context, entityType, entityId, onOpenChange, updateUiState],
  )

  return (
    <ResponsiveSheet open={open} onOpenChange={onOpenChange} title="Как добраться" context="directions">
      <div className="space-y-4 py-2">
        {/* FROM */}
        <fieldset>
          <legend className="mb-1.5 text-[12px] font-medium text-text-muted">Откуда</legend>
          <div className="grid grid-cols-1 gap-1.5">
            {fromOptions.map((opt) => {
              const Icon = opt.icon
              const selected = opt.id === from
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFrom(opt.id)}
                  aria-pressed={selected}
                  className={cn(
                    'flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-[13px] transition-colors',
                    selected
                      ? 'border-primary bg-primary/5 text-foreground'
                      : 'border-border-rest bg-white text-foreground hover:bg-surface-tinted',
                  )}
                >
                  <Icon size={14} className={cn('shrink-0', selected ? 'text-primary' : 'text-text-muted')} />
                  <span className="truncate">{opt.label}</span>
                </button>
              )
            })}
          </div>
        </fieldset>

        {/* MODE */}
        <fieldset>
          <legend className="mb-1.5 text-[12px] font-medium text-text-muted">Как ехать</legend>
          {/* 4 columns fits only marginally on 320 px. Bumping py-2 → py-2.5
              plus min-h-[44px] to guarantee HIG tap-target height; gap reduced
              at narrow widths to claw back the space. */}
          <div className="grid grid-cols-4 gap-1 sm:gap-1.5">
            {MODES.map((m) => {
              const Icon = m.icon
              const selected = m.id === mode
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  aria-pressed={selected}
                  className={cn(
                    'flex flex-col items-center justify-center gap-1 rounded-xl border px-1 py-2.5 text-[11px] font-medium transition-colors min-h-[44px]',
                    selected
                      ? 'border-primary bg-primary/5 text-primary'
                      : 'border-border-rest bg-white text-foreground hover:bg-surface-tinted',
                  )}
                >
                  <Icon size={16} aria-hidden="true" />
                  {m.label}
                </button>
              )
            })}
          </div>
        </fieldset>

        {/* PROVIDER */}
        <fieldset>
          <legend className="mb-1.5 text-[12px] font-medium text-text-muted">Открыть в</legend>
          {visible.length === 0 ? (
            <p className="rounded-xl bg-surface-tinted px-3 py-2 text-[12px] text-text-muted">
              Нет подходящего приложения для выбранного способа. Попробуйте другой режим.
            </p>
          ) : (
            <div className="space-y-1.5">
              {visible.map((provider) => (
                <button
                  key={provider.id}
                  onClick={() => openProvider(provider, false)}
                  className="flex w-full items-center gap-3 rounded-xl border border-border-rest bg-white px-4 py-3 text-left transition-colors hover:bg-surface-tinted active:scale-[0.99]"
                >
                  <span className="text-[20px]" aria-hidden="true">
                    {provider.emoji ?? '🧭'}
                  </span>
                  <span className="flex-1 text-[14px] font-medium text-foreground">{provider.label}</span>
                  <Navigation2 size={14} className="text-text-muted" aria-hidden="true" />
                </button>
              ))}
              <button
                onClick={() => visible[0] && openProvider(visible[0], true)}
                className="mt-1 w-full text-[12px] text-text-muted underline underline-offset-2"
              >
                Всегда использовать {visible[0]?.label}
              </button>
            </div>
          )}
        </fieldset>
      </div>
    </ResponsiveSheet>
  )
}

function loadMode(): TransportMode {
  if (typeof window === 'undefined') return 'car'
  try {
    const v = window.localStorage.getItem(LEGACY_MODE_PREF_KEY)
    if (v === 'car' || v === 'public' || v === 'walk' || v === 'taxi') return v
  } catch {
    /* ignore */
  }
  return 'car'
}

/** Read persisted preference; null if user hasn't chosen a default yet. */
export function getPreferredRouteProvider(): RouteProvider | null {
  if (typeof window === 'undefined') return null
  try {
    const v = window.localStorage.getItem(LEGACY_PROVIDER_PREF_KEY)
    return (v as RouteProvider) || null
  } catch {
    return null
  }
}

/** Clear persisted preference (e.g., from client profile settings). */
export function clearPreferredRouteProvider(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(LEGACY_PROVIDER_PREF_KEY)
    window.localStorage.removeItem(LEGACY_MODE_PREF_KEY)
  } catch {
    /* ignore */
  }
}
