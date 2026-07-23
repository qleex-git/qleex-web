'use client'

import { useState } from 'react'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { Button } from '@/components/ui/button'
import { MapPin } from 'lucide-react'

interface LocationPrePromptProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onLocationGranted: (coords: { lat: number; lng: number; accuracy?: number }) => void
  onDismiss: () => void
  /**
   * Called when the native geolocation request fails (the user pressed Block,
   * or a timeout / position-unavailable error). When provided, the PARENT owns
   * the failure UX — it should close the sheet and fall back — and the inline
   * error is NOT shown. When omitted, the sheet keeps its own inline error and
   * stays open so the user can retry.
   *
   * Of the three call sites, `DetectCityButton` and `LocationAutoPrompt` pass it
   * — an inline "не удалось" inside the explainer is a dead end, whereas those
   * parents can offer the browser-specific guide and resume afterwards.
   * `MastersCatalogPage` deliberately does not: there the sheet is the whole
   * interaction, so keeping it open with an inline retry is the better shape.
   *
   * `code` is the raw `GeolocationPositionError.code` (1 = PERMISSION_DENIED,
   * 2 = POSITION_UNAVAILABLE, 3 = TIMEOUT). Without it a parent cannot tell a
   * block from a bad fix, and would send a user whose settings are already
   * correct off to "fix" them.
   */
  onError?: (message: string, code?: number) => void
}

export function LocationPrePrompt({ open, onOpenChange, onLocationGranted, onDismiss, onError }: LocationPrePromptProps) {
  const [requesting, setRequesting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function handleAllow() {
    setRequesting(true)
    setError(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setRequesting(false)
        onLocationGranted({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        })
        onOpenChange(false)
      },
      (err) => {
        setRequesting(false)
        const message = 'Не удалось получить доступ к геолокации'
        if (onError) {
          // Parent-owned failure UX (auto-prompt: close + remember + IP fallback).
          onError(message, err?.code)
          onOpenChange(false)
        } else {
          setError(message)
        }
      },
      { enableHighAccuracy: false, timeout: 10000 },
    )
  }

  function handleDismiss() {
    onDismiss()
    onOpenChange(false)
  }

  return (
    <ResponsiveSheet open={open} onOpenChange={onOpenChange} context="location-pre-prompt" title="Поиск мастеров рядом">
      <div className="space-y-4 p-1">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
            <MapPin className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h3 className="font-semibold">Поиск мастеров рядом</h3>
            <p className="text-sm text-text-muted">
              Покажем мастеров поблизости от вас
            </p>
          </div>
        </div>

        <p className="text-sm text-text-muted">
          Чтобы показать мастеров поблизости, нам нужен доступ к вашей геолокации.
          Мы не храним координаты — они используются только для сортировки.
        </p>

        {error && (
          <p className="text-sm text-state-error">{error}</p>
        )}

        <div className="flex gap-2">
          <Button onClick={handleAllow} disabled={requesting} className="flex-1">
            {requesting ? 'Определяем...' : 'Разрешить доступ'}
          </Button>
          <Button variant="ghost" onClick={handleDismiss} disabled={requesting}>
            Не сейчас
          </Button>
        </div>
      </div>
    </ResponsiveSheet>
  )
}
