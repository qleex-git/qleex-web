'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigation, Loader2 } from 'lucide-react'
import { usePermission } from '@/hooks/usePermission'
import { LocationPrePrompt } from '@/components/permissions/LocationPrePrompt'
import { LocationHelpSheet } from '@/components/permissions/LocationHelpSheet'
import { resolveCityFromPoint } from '@/lib/location/detect-city'
import { trackCityDetect } from '@/lib/location/analytics'
import type { City } from '@/stores/city'
import { cn } from '@/lib/utils'

interface DetectCityButtonProps {
  /** Called with the resolved city and the confidence of the fix. */
  onDetected: (city: City, confidence: 'high' | 'low') => void
  className?: string
}

type Status = 'idle' | 'locating' | 'denied' | 'unsupported' | 'notfound'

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

  const handleClick = useCallback(() => {
    if (inFlight.current) return // a locate is already running
    setStatus('idle')
    if (!perm.isSupported) {
      trackCityDetect({ outcome: 'unsupported' })
      setStatus('unsupported')
      return
    }
    if (perm.isDenied) {
      trackCityDetect({ outcome: 'denied' })
      setStatus('denied')
      return
    }
    if (perm.isGranted) {
      // Already granted — locate silently, capturing accuracy for confidence gating.
      trackCityDetect({ outcome: 'requested', source: 'granted' })
      inFlight.current = true
      setStatus('locating')
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy),
        () => {
          inFlight.current = false
          if (mounted.current) setStatus('denied')
        },
        { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
      )
      return
    }
    // 'prompt' / 'unknown' → soft pre-permission explainer before the native dialog.
    trackCityDetect({ outcome: 'requested', source: 'prompt' })
    setPrePromptOpen(true)
  }, [perm.isSupported, perm.isDenied, perm.isGranted, resolve])

  const hint =
    status === 'denied'
      ? 'Доступ к геолокации запрещён — включите его в настройках браузера или выберите город вручную.'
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
        onDismiss={() => {
          trackCityDetect({ outcome: 'dismissed', source: 'prompt' })
          setStatus('idle')
        }}
      />
    </div>
  )
}
