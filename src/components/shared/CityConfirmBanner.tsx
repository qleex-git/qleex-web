'use client'

import { useEffect, useMemo, useState } from 'react'
import { MapPin, X } from 'lucide-react'
import { CityPicker } from '@/components/shared/CitySheet'
import { CLARIFIED_COOKIE, writeCityCookieClient, type ClarifiedState } from '@/lib/city-cookie'
import { FALLBACK_CITIES, useCityStore } from '@/stores/city'
import { useGeoPromptStore } from '@/stores/geoPrompt'
import { cn } from '@/lib/utils'

/**
 * Read the `qleex_city_clarified` cookie purely client-side.
 *
 * SSR returns null deliberately — we don't render the banner on the server
 * because the cookie state isn't part of the routing decision and rendering
 * it SSR would flash for users with `clarified=TRUE`.
 */
function readClarifiedCookie(): ClarifiedState | null {
  if (typeof document === 'undefined') return null
  const match = document.cookie
    .split('; ')
    .find((c) => c.startsWith(`${CLARIFIED_COOKIE}=`))
  if (!match) return null
  const value = match.slice(CLARIFIED_COOKIE.length + 1)
  if (value === 'NOT_SET' || value === 'TRUE' || value === 'FALSE') return value
  return null
}

/**
 * Short settle delay before the plate appears — long enough for the GPS
 * priming card ({@link LocationAutoPrompt}) to reserve the ask slot
 * (`gpsAskActive`) so the two never flash together, short enough to still feel
 * immediate on pages where no GPS card runs.
 */
const APPEAR_DELAY_MS = 700

/**
 * Passive city-confirm plate — the Ozon / Wildberries / Avito pattern:
 * "Ваш город — Москва?" with a one-tap confirm and a "не мой город" escape.
 *
 * Bottom-anchored (above the mobile BottomNav + safe area), non-blocking, with
 * a soft slide-up entrance. Visible ONLY when the IP-detected city is still
 * unconfirmed (`clarified === 'NOT_SET'`) AND the GPS priming card isn't the
 * active ask (`!gpsAskActive`). Confirming or picking a different city clears
 * it for the cookie TTL; the ✕ records an explicit "not now".
 *
 * Render only on the client subdomain — caller gates via `showClientChrome`.
 */
export function CityConfirmBanner() {
  const { selectedCity, setCity } = useCityStore()
  const gpsAskActive = useGeoPromptStore((s) => s.gpsAskActive)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [clarified, setClarified] = useState<ClarifiedState | null>(null)
  const [ready, setReady] = useState(false)
  const [entered, setEntered] = useState(false)

  useEffect(() => {
    // Read cookie post-mount to avoid hydration mismatch (SSR has no document).
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydration-safe cookie read
    setClarified(readClarifiedCookie())
    const t = setTimeout(() => setReady(true), APPEAR_DELAY_MS)
    return () => clearTimeout(t)
  }, [])

  const visible =
    ready && clarified === 'NOT_SET' && Boolean(selectedCity) && !gpsAskActive

  // Trigger the slide-up on the frame after the plate first becomes visible.
  useEffect(() => {
    if (!visible) return
    const r = requestAnimationFrame(() => setEntered(true))
    return () => cancelAnimationFrame(r)
  }, [visible])

  const popularCities = useMemo(() => FALLBACK_CITIES.filter((c) => c.isPopular), [])

  if (!visible) return null

  const confirm = () => {
    writeCityCookieClient(CLARIFIED_COOKIE, 'TRUE')
    setClarified('TRUE')
  }
  const dismiss = () => {
    // Explicit ✕ = active "not now"; won't re-show within the cookie TTL.
    writeCityCookieClient(CLARIFIED_COOKIE, 'FALSE')
    setClarified('FALSE')
  }

  return (
    <div
      className={cn(
        'pointer-events-none fixed inset-x-0 z-40 flex justify-center px-3',
        'bottom-[calc(var(--bottom-nav-h,0px)+var(--sai-bottom,0px)+0.75rem)]',
        'md:bottom-[calc(var(--sai-bottom,0px)+1.5rem)]',
      )}
    >
      <div
        data-testid="city-confirm-banner"
        role="region"
        aria-label="Подтверждение города"
        className={cn(
          'pointer-events-auto w-full max-w-md rounded-2xl border border-border-rest',
          'bg-card/95 p-4 shadow-2xl backdrop-blur-xl',
          'transition-all duration-300 ease-out motion-reduce:transition-none',
          entered ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0',
        )}
      >
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10">
            <MapPin size={18} className="text-primary" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold leading-snug text-foreground">
              Ваш город — {selectedCity.name}?
            </p>
            <p className="mt-0.5 text-xs text-text-muted">
              Определили автоматически — проверьте, всё ли верно
            </p>
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Закрыть"
            data-testid="city-banner-dismiss"
            className="-mr-1 -mt-1 flex size-7 shrink-0 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-tinted"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={confirm}
            data-testid="city-banner-confirm"
            className="flex-1 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-transform hover:scale-[1.02] active:scale-[0.98]"
          >
            Да, верно
          </button>
          <CityPicker
            open={pickerOpen}
            onOpenChange={setPickerOpen}
            selected={selectedCity}
            onSelect={(city) => {
              // setCity writes both cookies (CITY + CLARIFIED=TRUE).
              setCity(city)
              setClarified('TRUE')
              setPickerOpen(false)
            }}
            cities={popularCities}
          >
            <button
              type="button"
              data-testid="city-banner-change"
              className="flex-1 rounded-full border border-border-rest bg-surface-base px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-tinted"
            >
              Не мой город
            </button>
          </CityPicker>
        </div>
      </div>
    </div>
  )
}
