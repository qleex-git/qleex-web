'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { Navigation } from 'lucide-react'
import { isGpsPromptAllowedPath } from '@/components/permissions/LocationAutoPrompt'
import { usePermission } from '@/hooks/usePermission'
import { isGpsCityDetectEnabled } from '@/lib/features'
import { resolveCityFromPoint } from '@/lib/location/detect-city'
import { trackTravelNudge } from '@/lib/location/analytics'
import { CLARIFIED_COOKIE, type ClarifiedState } from '@/lib/city-cookie'
import { useCityStore, cityPrepositional, type City } from '@/stores/city'
import { cn } from '@/lib/utils'

/**
 * Read the `qleex_city_clarified` cookie purely client-side.
 *
 * Mirrors {@link CityConfirmBanner}'s helper — SSR returns null (no document),
 * so this nudge never renders on the server and never flashes during hydration.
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
 * Per-detected-city dismissal flag. Keyed by the DETECTED city id (not the
 * pinned one) so "Остаться" silences the nudge for THAT city only — travel to a
 * third city still nudges. localStorage is wrapped because private-mode Safari
 * throws on access.
 */
const DISMISS_PREFIX = 'qleex-travel-nudge-dismissed:'

/** Min interval between silent GPS travel re-checks (a discovery-page visit
 *  re-checks, but no more often than this). */
const TRAVEL_RECHECK_MS = 60_000

function isTravelNudgeDismissed(cityId: string): boolean {
  try {
    return localStorage.getItem(`${DISMISS_PREFIX}${cityId}`) === '1'
  } catch {
    return false
  }
}

function markTravelNudgeDismissed(cityId: string): void {
  try {
    localStorage.setItem(`${DISMISS_PREFIX}${cityId}`, '1')
  } catch {
    // Private mode / storage disabled — a re-nudge on next visit is acceptable.
  }
}

/**
 * Travel city-mismatch nudge — closes the "pinned forever" hole.
 *
 * Once a user confirms their city (`qleex_city_clarified='TRUE'`), the app
 * never re-checks — even after they physically travel to another served city.
 * This component does a SILENT, background, high-confidence GPS check on
 * discovery pages (never prompts — only acts when permission is ALREADY
 * granted) and, when the detected served city differs from the pinned one,
 * surfaces a small bottom card offering a one-tap switch.
 *
 * Mutually exclusive with {@link CityConfirmBanner} by construction: that plate
 * shows only while `clarified === 'NOT_SET'`; this one only while
 * `clarified === 'TRUE'`. No cross-component coordination needed.
 *
 * Render only on the client subdomain — caller gates via `showClientChrome`.
 */
export function CityTravelNudge() {
  const pathname = usePathname()
  const onAllowedPath = isGpsPromptAllowedPath(pathname)
  const { isGranted } = usePermission('geolocation')
  const selectedCity = useCityStore((s) => s.selectedCity)
  const [detectedCity, setDetectedCity] = useState<City | null>(null)
  const [entered, setEntered] = useState(false)
  // Throttle re-checks by wall-clock (not a session-wide run-once ref — this
  // component never unmounts, so a run-once ref would silently disable travel
  // detection for the rest of the session, defeating the whole feature). A fresh
  // discovery-page visit re-checks, at most once per TRAVEL_RECHECK_MS.
  const lastCheckRef = useRef(0)
  const inFlightRef = useRef(false)

  // Silent travel re-check. ONLY when permission is already granted — never
  // triggers a prompt. Re-runs on discovery-page navigation, throttled.
  useEffect(() => {
    if (!isGpsCityDetectEnabled()) return
    if (!onAllowedPath) return // discovery surfaces only
    if (!isGranted) return // never prompt — only silent when already granted
    if (readClarifiedCookie() !== 'TRUE') return // exclusive with the confirm banner
    if (detectedCity) return // a nudge is already up — don't overwrite it
    if (inFlightRef.current) return // a lookup is already running (Strict-Mode safe)
    if (Date.now() - lastCheckRef.current < TRAVEL_RECHECK_MS) return // throttled
    // Guard `permissions.query` being a FUNCTION and geolocation existing —
    // some embedded WebViews (Telegram on Android) stub these.
    if (
      typeof navigator === 'undefined' ||
      typeof navigator.permissions?.query !== 'function' ||
      !navigator.geolocation
    ) {
      return
    }
    // Stamp the throttle + in-flight gate SYNCHRONOUSLY (not inside the async
    // callback) so Strict Mode's double-invoke can't spawn two concurrent lookups.
    lastCheckRef.current = Date.now()
    inFlightRef.current = true
    let cancelled = false
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        inFlightRef.current = false
        if (cancelled) return
        const { city, confidence } = await resolveCityFromPoint(
          { lat: pos.coords.latitude, lng: pos.coords.longitude },
          pos.coords.accuracy,
        )
        if (cancelled) return
        // Only nudge on a confident, served, DIFFERENT city we haven't already
        // been told to stop nudging for. Re-read the pinned city via getState
        // AFTER the await so a manual pick during the round-trip wins.
        if (confidence !== 'high' || !city) return
        if (city.id === useCityStore.getState().selectedCity.id) return
        if (isTravelNudgeDismissed(city.id)) return
        setDetectedCity(city)
      },
      () => {
        // GPS error/denied at the OS level → stay on the pinned city silently.
        inFlightRef.current = false
      },
      // 120s max age (matches the background refine in CityProvider): tolerate a
      // slightly stale fix, but not a 5-min one that could be a different city.
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 120_000 },
    )
    return () => {
      cancelled = true
    }
  }, [isGranted, onAllowedPath, selectedCity, pathname, detectedCity])

  // Slide-up entrance the frame after the card first mounts. `entered` is reset
  // to false in the dismiss handlers (synchronously) so a later nudge for a
  // third city re-plays the animation.
  useEffect(() => {
    if (!detectedCity) return
    trackTravelNudge({
      outcome: 'shown',
      fromCityId: useCityStore.getState().selectedCity.id,
      toCityId: detectedCity.id,
    })
    const r = requestAnimationFrame(() => setEntered(true))
    return () => cancelAnimationFrame(r)
  }, [detectedCity])

  // Also gate render on the path: if the nudge was raised on a discovery page
  // and the user navigated into a booking/auth/chat flow, don't keep the card
  // on screen there. It re-appears when they return to a discovery surface.
  if (!detectedCity || !onAllowedPath) return null

  const switchCity = () => {
    trackTravelNudge({
      outcome: 'switch',
      fromCityId: useCityStore.getState().selectedCity.id,
      toCityId: detectedCity.id,
    })
    // setCity writes the CITY + CLARIFIED=TRUE cookies and flips isInferred.
    useCityStore.getState().setCity(detectedCity)
    setEntered(false)
    setDetectedCity(null)
  }
  const stay = () => {
    trackTravelNudge({ outcome: 'stay', toCityId: detectedCity.id })
    // Remember the dismissal so we never re-nag for THIS detected city.
    markTravelNudgeDismissed(detectedCity.id)
    setEntered(false)
    setDetectedCity(null)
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
        data-testid="city-travel-nudge"
        role="region"
        aria-label="Смена города при поездке"
        className={cn(
          'pointer-events-auto w-full max-w-md rounded-2xl border border-border-rest',
          'bg-card/95 p-4 shadow-2xl backdrop-blur-xl',
          'transition-all duration-300 ease-out motion-reduce:transition-none',
          entered ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0',
        )}
      >
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10">
            <Navigation size={18} className="text-primary" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-base font-semibold leading-snug text-foreground">
              Вы сейчас в {cityPrepositional(detectedCity)}.
            </p>
            <p className="mt-0.5 text-xs text-text-muted">
              Показать мастеров здесь?
            </p>
          </div>
        </div>

        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={switchCity}
            data-testid="travel-nudge-switch"
            className="flex-1 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-transform hover:scale-[1.02] active:scale-[0.98]"
          >
            {/* «Переключить: Казань», а не «Переключить на Казань»: это
                ВИНИТЕЛЬНЫЙ падеж («на Казань» / «на Москву»), таблицы которого
                у нас нет и заводить её ради одной кнопки незачем. Двоеточие
                снимает падеж — имя остаётся в именительном и читается
                правильно для любого города. */}
            Переключить: {detectedCity.name}
          </button>
          <button
            type="button"
            onClick={stay}
            data-testid="travel-nudge-stay"
            className="flex-1 rounded-full border border-border-rest bg-surface-base px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-tinted"
          >
            Остаться в {cityPrepositional(selectedCity)}
          </button>
        </div>
      </div>
    </div>
  )
}
