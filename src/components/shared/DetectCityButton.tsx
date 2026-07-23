'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigation, Loader2 } from 'lucide-react'
import { usePermission } from '@/hooks/usePermission'
import { LocationPrePrompt } from '@/components/permissions/LocationPrePrompt'
import { LocationHelpSheet } from '@/components/permissions/LocationHelpSheet'
import { detectBrowser } from '@/lib/browser-detect'
import { resolveCityFromPoint } from '@/lib/location/detect-city'
import { trackCityDetect } from '@/lib/location/analytics'
import type { City } from '@/stores/city'
import { cn } from '@/lib/utils'

interface DetectCityButtonProps {
  /** Called with the resolved city and the confidence of the fix. */
  onDetected: (city: City, confidence: 'high' | 'low') => void
  className?: string
}

type Status = 'idle' | 'locating' | 'denied' | 'unsupported' | 'notfound' | 'failed'

/**
 * "Определить автоматически" — the Yandex-Eda-style active city detection.
 * Permission-primed: never auto-prompts; on first use shows the soft
 * {@link LocationPrePrompt} explainer before the native dialog. Branches on the
 * Permissions API state and degrades gracefully (denied → manual hint).
 */
export function DetectCityButton({ onDetected, className }: DetectCityButtonProps) {
  const perm = usePermission('geolocation')
  const [prePromptOpen, setPrePromptOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [status, setStatus] = useState<Status>('idle')
  // Guard against (a) committing a city after the picker is dismissed mid-fix
  // (getCurrentPosition can't be cancelled) and (b) double-firing on rapid taps.
  const mounted = useRef(true)
  const inFlight = useRef(false)
  /** The user pressed the button at least once — arms the auto-recovery below. */
  const asked = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const resolve = useCallback(
    async (lat: number, lng: number, accuracy?: number | null) => {
      if (mounted.current) setStatus('locating')
      try {
        const { city, confidence } = await resolveCityFromPoint({ lat, lng }, accuracy)
        if (!mounted.current) return // picker dismissed mid-request → don't switch silently
        if (city) {
          trackCityDetect({ outcome: confidence })
          onDetected(city, confidence)
          setStatus('idle')
        } else {
          // Re-check mounted: it may have changed between the await resolution and
          // this branch (the guard above only covers the truthy path otherwise).
          if (!mounted.current) return
          trackCityDetect({ outcome: 'notfound' })
          setStatus('notfound')
        }
      } finally {
        inFlight.current = false
      }
    },
    [onDetected],
  )

  /** Fire the actual position request. Distinguishes a block from a bad fix. */
  const locate = useCallback(() => {
    inFlight.current = true
    setStatus('locating')
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy),
      (err) => {
        inFlight.current = false
        if (!mounted.current) return
        // A timeout or an unavailable fix is NOT a denial — telling the user to
        // go fix a browser setting that is already correct sends them on a
        // pointless errand. Only PERMISSION_DENIED earns the settings guide.
        const blocked = err.code === err.PERMISSION_DENIED
        trackCityDetect({ outcome: blocked ? 'denied' : 'notfound' })
        setStatus(blocked ? 'denied' : 'failed')
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    )
  }, [resolve])

  const handleClick = useCallback(() => {
    if (inFlight.current) return // a locate is already running
    setStatus('idle')
    asked.current = true
    if (!perm.isSupported) {
      trackCityDetect({ outcome: 'unsupported' })
      setStatus('unsupported')
      return
    }
    if (perm.isGranted) {
      trackCityDetect({ outcome: 'requested', source: 'granted' })
      locate()
      return
    }
    if (perm.isDenied) {
      // Try ANYWAY rather than refusing. A genuinely blocked permission rejects
      // instantly with PERMISSION_DENIED and shows no dialog, so this costs the
      // user nothing — and refusing is wrong in three real cases, all verified
      // against WebKit/Chromium sources in 2026-07:
      //  - WebKit does not persist a dialog denial the way Chromium does: a
      //    later visit reports 'prompt' again and re-asks. Hiding the retry
      //    behind a queried 'denied' throws that recovery away.
      //  - Chrome's auto-block after repeated DISMISSALS is an embargo that
      //    expires by itself after 7 days. Nothing about the user's settings
      //    changes — the button simply starts working again.
      //  - The cached state can lag a permission the user already re-allowed.
      // Pressing the button again IS the retry — no settings round-trip needed
      // once the block is lifted.
      trackCityDetect({ outcome: 'requested', source: 'denied-retry' })
      locate()
      return
    }
    // 'prompt' / 'unknown' → soft pre-permission explainer before the native dialog.
    trackCityDetect({ outcome: 'requested', source: 'prompt' })
    setPrePromptOpen(true)
  }, [perm.isSupported, perm.isDenied, perm.isGranted, locate])

  // Auto-recovery: the user opened the guide, flipped the site permission and
  // came back. `PermissionStatus.onchange` (shared subscription in usePermission)
  // reports that live, so resume the detection they already asked for instead of
  // making them find and press the button a second time.
  //
  // Keyed on the TRANSITION into `granted`, not on the state itself. Reacting to
  // the state would re-fire on every render while the permission is already
  // granted — so a `denied` result from a grant that the geolocation stack
  // rejects anyway (a revoked OS-level service, say) would instantly relocate,
  // wipe its own error message and loop.
  //
  // Only `denied` resumes. A timeout must NOT auto-retry: the permission never
  // changed, so nothing has been fixed, and a retry loop would hammer the
  // positioning stack while the user watches a spinner that never resolves.
  const wasGranted = useRef(perm.isGranted)
  useEffect(() => {
    const justGranted = perm.isGranted && !wasGranted.current
    wasGranted.current = perm.isGranted
    if (!justGranted || !asked.current || inFlight.current) return
    if (status !== 'denied') return
    locate()
  }, [perm.isGranted, status, locate])

  // Firefox's recovery path RESETS the permission rather than granting it, so it
  // lands on 'prompt', not 'granted'. Nothing to resume — but leaving the block
  // message under a button that will now work reads as broken. Clear it so the
  // control looks exactly as it did before the refusal.
  //
  // Gated on the denied → prompt TRANSITION, never on "state is prompt". WebKit
  // does not report a dialog denial as 'denied' — it keeps saying 'prompt' for a
  // blocked origin — so reacting to the state itself would erase the refusal
  // message the instant it appeared, on exactly the browsers where the user most
  // needs it.
  const wasDenied = useRef(perm.isDenied)
  useEffect(() => {
    const justReset = wasDenied.current && !perm.isDenied && !perm.isGranted
    wasDenied.current = perm.isDenied
    if (justReset && status === 'denied' && !inFlight.current) setStatus('idle')
  }, [perm.isDenied, perm.isGranted, status])

  // Can the auto-resume effect above actually fire here? It hangs on
  // PermissionStatus.onchange, which needs TWO things, so this needs two gates —
  // UA sniffing alone gets it wrong in both directions:
  //  - The Permissions API must EXIST. Android WebView has none, yet a generic
  //    in-app WebView (VK, Instagram, a partner app — anything without the
  //    Telegram marker detectBrowser keys on) still carries "Chrome" in its UA
  //    and would be classified 'chrome'. Promising "продолжим сами" there
  //    strands the user: nothing can ever tell the page the permission changed.
  //  - The engine must actually FIRE the event. Safari ships the handler but
  //    never fires it (WebKit bug 259432) — and Safari DOES have the Permissions
  //    API, so the capability check alone would wrongly include it.
  // Both together: API present (excludes WebView) AND a firing engine (excludes
  // Safari). Memoised because detectBrowser/navigator must not run SSR-side.
  const resumesItself = useMemo(() => {
    if (typeof navigator === 'undefined' || typeof navigator.permissions?.query !== 'function') {
      return false
    }
    const kind = detectBrowser()
    return kind === 'chrome' || kind === 'edge' || kind === 'yandex' || kind === 'firefox'
  }, [])

  const hint =
    status === 'denied'
      ? // Not "запрещён — идите в настройки". The browser blocks re-asking, not
        // us, and the way back is one tap on the same button once the block is
        // lifted — so say that, and keep the guide as the secondary path.
        //
        // Browser-aware on purpose: "мы продолжим сами" is only true where
        // PermissionStatus.onchange actually fires. Safari ships the handler but
        // never fires it (WebKit bug 259432), and Android WebView has no
        // Permissions API at all — promising auto-continuation there would leave
        // the user staring at a page that has no idea anything changed. Same
        // split as LocationHelpSheet's per-browser final step.
        resumesItself
        ? 'Браузер блокирует доступ к геолокации. Разрешите его для сайта — мы продолжим сами.'
        : 'Браузер блокирует доступ к геолокации. Разрешите его для сайта и нажмите ещё раз.'
      : status === 'failed'
        ? 'Не удалось поймать сигнал — нажмите ещё раз.'
        : status === 'unsupported'
          ? 'Ваш браузер не поддерживает геолокацию — выберите город вручную.'
          : status === 'notfound'
            ? 'Не удалось определить город — выберите вручную.'
            : null

  return (
    <div className={className}>
      <button
        type="button"
        onClick={handleClick}
        disabled={status === 'locating'}
        data-testid="detect-city-button"
        className={cn(
          'flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors',
          'text-primary hover:bg-surface-tinted disabled:opacity-60',
        )}
      >
        {status === 'locating' ? (
          <Loader2 size={16} className="animate-spin" aria-hidden="true" />
        ) : (
          <Navigation size={16} aria-hidden="true" />
        )}
        {status === 'locating' ? 'Определяем…' : 'Определить автоматически'}
      </button>
      {hint && <p className="px-3 pb-1 text-xs text-text-muted">{hint}</p>}
      {(status === 'denied' || status === 'unsupported') && (
        <button
          type="button"
          onClick={() => setHelpOpen(true)}
          data-testid="detect-city-help-button"
          className="px-3 pb-1 text-xs font-medium text-primary hover:underline"
        >
          Как включить?
        </button>
      )}
      <LocationHelpSheet open={helpOpen} onOpenChange={setHelpOpen} />
      <LocationPrePrompt
        open={prePromptOpen}
        onOpenChange={setPrePromptOpen}
        onLocationGranted={({ lat, lng, accuracy }) => {
          inFlight.current = true
          resolve(lat, lng, accuracy ?? null)
        }}
        // Own the failure instead of letting the sheet keep an inline message.
        // Without this the FIRST real denial — the common case, since the first
        // click always routes through this explainer — left `status` at 'idle',
        // so the recovery guide and the auto-resume never armed. The user had to
        // press the button a second time before the feature that exists to help
        // them was even reachable.
        onError={(_message, code) => {
          const blocked = code === 1 // GeolocationPositionError.PERMISSION_DENIED
          trackCityDetect({ outcome: blocked ? 'denied' : 'notfound' })
          if (mounted.current) setStatus(blocked ? 'denied' : 'failed')
        }}
        onDismiss={() => {
          trackCityDetect({ outcome: 'dismissed', source: 'prompt' })
          setStatus('idle')
        }}
      />
    </div>
  )
}
