'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { LocationPrePrompt } from './LocationPrePrompt'
import { usePermission } from '@/hooks/usePermission'
import { isGpsCityDetectEnabled } from '@/lib/features'
import { resolveCityFromPoint } from '@/lib/location/detect-city'
import { hasSeenGeoPrompt, markGeoPromptSeen } from '@/lib/location/geo-prompt-storage'
import { trackCityDetect } from '@/lib/location/analytics'
import { useCityStore } from '@/stores/city'
import { useGeoPromptStore } from '@/stores/geoPrompt'
import type { ClarifiedState } from '@/lib/city-cookie'

interface LocationAutoPromptProps {
  /**
   * `qleex_city_clarified` cookie value at SSR. When `'TRUE'` the user already
   * locked in a city in a prior session — we skip the priming card entirely so
   * returning users are never re-asked.
   */
  initialClarified?: ClarifiedState | null
}

/**
 * Only auto-offer precise geolocation on discovery surfaces — never mid-flow
 * (booking, auth, chats, dashboards). The value prop ("мастеров рядом") only
 * makes sense while browsing; interrupting a booking with a permission ask is
 * exactly the intrusive pattern we're avoiding. Manual detection stays
 * available everywhere via the city picker.
 */
export function isGpsPromptAllowedPath(pathname: string | null): boolean {
  if (!pathname) return false
  if (pathname === '/') return true
  return (
    pathname.startsWith('/masters') ||
    pathname.startsWith('/categories') ||
    pathname.startsWith('/cities')
  )
}

/**
 * Settle delay before the priming sheet slides in. Auto-opening it *during*
 * first paint / hydration reads as a jarring interrupt; every top platform
 * (Yandex Eda, Uber, DoorDash) surfaces the "разрешить геолокацию" ask a beat
 * after the page is interactive. 1.2 s is long enough to feel intentional,
 * short enough to still be "on entry".
 */
export const AUTO_SHOW_DELAY_MS = 1200

/**
 * How long to wait for `navigator.permissions.query()` to settle before giving
 * up and showing the card anyway. Covers the rare case where the API exists but
 * its promise hangs — without a cap the `unknown` state would block the card
 * forever. Comfortably longer than a healthy query (which resolves in ms).
 */
export const PERM_RESOLVE_TIMEOUT_MS = 3000

/**
 * First-visit geolocation priming — the top-tier "request on entry" pattern.
 *
 * The *card* auto-appears on first visit; the *native browser dialog* only
 * fires when the user taps "Разрешить доступ". This is the deliberate design:
 * firing `getCurrentPosition()` raw on load is the one anti-pattern every major
 * platform avoids because (a) a reflexive "Block" makes the permission sticky —
 * it can never be re-requested from code, permanently stranding the user in the
 * grey "Доступ запрещён" state — and (b) iOS Safari silently ignores a
 * position request without a user gesture. Priming first lifts grant rates ~2–3×
 * and never burns the permission.
 *
 * Eligibility (all must hold):
 *  - GPS city-detect feature enabled.
 *  - City not already confirmed in a prior session (`clarified !== 'TRUE'`).
 *  - `navigator.geolocation` exists.
 *  - Permission is NOT already `granted` (the silent refine in `CityProvider`
 *    handles that without interrupting) and NOT `denied` (can't re-prompt).
 *  - Not shown before (localStorage flag — once per user).
 *
 * On grant: a high-confidence city-grade fix PINS the city (`setCity`, which
 * also sets `clarified=TRUE` so the soft confirm banner won't double-ask); a
 * coarse fix seeds an *inferred* guess and lets the confirm banner ask "Похоже,
 * вы в …?" rather than hard-switching on a possibly-wrong city. Denial / dismiss
 * / no-match all fall back to the IP-detected city and are remembered.
 *
 * Browser adaptation: when the Permissions API is unavailable (older Safari,
 * some embedded WebViews) we can't read granted/denied, so we show the card
 * once anyway — the gesture-driven request works, and a prior OS-level denial
 * simply errors into the remembered fallback.
 */
export function LocationAutoPrompt({ initialClarified }: LocationAutoPromptProps) {
  const perm = usePermission('geolocation')
  const pathname = usePathname()
  const setCity = useCityStore((s) => s.setCity)
  const setInitialCity = useCityStore((s) => s.setInitialCity)
  const setGpsAskActive = useGeoPromptStore((s) => s.setGpsAskActive)
  const [armed, setArmed] = useState(false)
  const [open, setOpen] = useState(false)
  const [permTimedOut, setPermTimedOut] = useState(false)
  // `done` = the card was shown and then closed (resolved OR closed by navigating
  // off a discovery page). Once done it never reopens and releases the ask slot.
  const [done, setDone] = useState(false)
  const shownRef = useRef(false)
  const onAllowedPath = isGpsPromptAllowedPath(pathname)

  // Failsafe for a Permissions API that never settles (rare browser bug — the
  // query() promise hangs, so `perm.state` stays 'unknown' forever). Without
  // this the eligibility gate below would block arming indefinitely. After the
  // grace window we stop waiting and treat it like "API absent" — show once.
  useEffect(() => {
    if (perm.state !== 'unknown') return
    const t = setTimeout(() => setPermTimedOut(true), PERM_RESOLVE_TIMEOUT_MS)
    return () => clearTimeout(t)
  }, [perm.state])

  // Decide eligibility. Arms the show-timer exactly once — gating on `armed`
  // keeps this idempotent across the re-renders that Permissions-API resolution
  // triggers (state: 'unknown' → 'prompt').
  useEffect(() => {
    if (armed) return
    if (!isGpsCityDetectEnabled()) return
    if (!onAllowedPath) return // discovery surfaces only — never mid-flow
    if (initialClarified === 'TRUE') return
    if (typeof navigator === 'undefined' || !navigator.geolocation) return

    // Guard `permissions.query` being a FUNCTION (not merely present) — some
    // embedded WebViews (Telegram on Android) stub it and throw synchronously.
    const permApiAvailable = typeof navigator.permissions?.query === 'function'
    if (permApiAvailable) {
      // 'unknown' = query still resolving → wait, but not forever (permTimedOut).
      if (perm.state === 'unknown' && !permTimedOut) return
      if (perm.isGranted || perm.isDenied) return
    }

    if (hasSeenGeoPrompt()) return

    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-shot arm, gated by `armed`
    setArmed(true)
  }, [armed, onAllowedPath, perm.state, perm.isGranted, perm.isDenied, permTimedOut, initialClarified])

  // Reserve the "city ask" slot only while the card is genuinely pending on a
  // discovery page (armed, on an allowed path, not yet done). Releasing it when
  // we leave a discovery path — or once the card resolves — lets the passive
  // confirm plate take over as the fallback and never leaves it stuck-suppressed.
  useEffect(() => {
    if (armed && onAllowedPath && !done) {
      setGpsAskActive(true)
      return () => setGpsAskActive(false)
    }
    setGpsAskActive(false)
  }, [armed, onAllowedPath, done, setGpsAskActive])

  // If the sheet is open and the user navigates OFF a discovery page (booking,
  // auth, chats, …), close it — never leave the permission ask on a mid-flow
  // page. Mark it done so it can't reopen when they return.
  useEffect(() => {
    if (!open || onAllowedPath) return
    // Sync to an external system (the router path): the user left a discovery
    // surface, so tear the sheet down. eslint-disable — legitimate external sync.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- external nav sync
    setOpen(false)
    setDone(true)
  }, [open, onAllowedPath])

  // Once armed, surface the card after the settle delay — but only while the
  // tab is actually visible (don't fire the ask into a backgrounded tab) AND
  // still on a discovery page (re-checked here, not just at arm time, so a
  // navigation during the delay can't pop the sheet mid-flow).
  useEffect(() => {
    if (!armed || !onAllowedPath || done || shownRef.current) return
    let timer: ReturnType<typeof setTimeout> | null = null
    const schedule = () => {
      timer = setTimeout(() => setOpen(true), AUTO_SHOW_DELAY_MS)
    }
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      const onVisible = () => {
        if (document.visibilityState === 'visible') {
          document.removeEventListener('visibilitychange', onVisible)
          schedule()
        }
      }
      document.addEventListener('visibilitychange', onVisible)
      return () => {
        document.removeEventListener('visibilitychange', onVisible)
        if (timer) clearTimeout(timer)
      }
    }
    schedule()
    return () => {
      if (timer) clearTimeout(timer)
    }
  }, [armed, onAllowedPath, done])

  // The instant the card actually appears: remember it (so it never auto-shows
  // again — even if this component unmounts while the sheet is still open, e.g.
  // host-context change) and fire the "shown" funnel event. Both exactly once.
  useEffect(() => {
    if (open && !shownRef.current) {
      shownRef.current = true
      markGeoPromptSeen()
      trackCityDetect({ outcome: 'requested', source: 'prompt' })
    }
  }, [open])

  async function handleGranted(coords: { lat: number; lng: number; accuracy?: number }) {
    const { city, confidence } = await resolveCityFromPoint(
      { lat: coords.lat, lng: coords.lng },
      coords.accuracy,
    )
    if (!city) {
      trackCityDetect({ outcome: 'notfound' })
      return
    }
    trackCityDetect({ outcome: confidence })
    // Reverse-geocode is real I/O (hundreds of ms). If the user made an EXPLICIT
    // city pick during that window (city switcher / confirm banner), it must win
    // — re-check `isInferred` AFTER the await. `setInitialCity` already no-ops
    // when non-inferred; the high-confidence `setCity` path needs the same guard
    // or it would clobber the just-made explicit choice (and re-flip clarified).
    if (!useCityStore.getState().isInferred) return
    if (confidence === 'high') {
      // Confident city-grade fix → pin it (writes cookie + clarified=TRUE).
      setCity(city)
    } else {
      // Coarse fix → seed as an inferred guess; the soft confirm banner asks.
      setInitialCity(city, false)
    }
  }

  return (
    <LocationPrePrompt
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) {
          // Any close (button, backdrop, swipe) = shown once → never auto-nag
          // again. `done` releases the ask slot (via the effect) so the confirm
          // plate can take over.
          markGeoPromptSeen()
          setDone(true)
        }
      }}
      onLocationGranted={handleGranted}
      onError={() => {
        // Native prompt denied / timed out. Sheet self-closes (onOpenChange
        // marks seen); IP-detected city stays as the fallback.
        trackCityDetect({ outcome: 'denied' })
      }}
      onDismiss={() => {
        // "Не сейчас" — onOpenChange already marked seen + closed.
        trackCityDetect({ outcome: 'dismissed', source: 'prompt' })
      }}
    />
  )
}
