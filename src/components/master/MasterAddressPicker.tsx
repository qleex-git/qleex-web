'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Crosshair, MapPin, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { AddressInput } from './AddressInput'
import { LazyMapView } from '@/components/shared/LazyMapView'
import { ArrivalDetailsForm } from '@/components/location/picker/ArrivalDetailsForm'
import { useMapReverse, HOUSE_ZOOM } from '@/lib/location/useMapReverse'
import type { PrecisionLevel, Location as GeoLocation, LatLng, AccessNotes } from '@/lib/location/types'
import { cn } from '@/lib/utils'

export interface MasterAddressResult {
  address: string
  lat?: number
  lng?: number
  precisionLevel: PrecisionLevel
  geoSource: GeoLocation['geoSource']
  landmark?: string
  fiasId?: string
  kladrId?: string
  /** Arrival details (apartment / entrance / floor / intercom) — at-home masters
   *  fill these so clients can find them. Empty object when none. */
  accessNotes?: AccessNotes
}

interface MasterAddressPickerProps {
  /** Current committed address string (for editing an existing profile). */
  value: string
  /** Committed coords (for re-centering when editing). */
  initialCoords?: LatLng | null
  /** Bias suggestions + initial map centre to this city. */
  cityHint?: string
  error?: boolean
  needsVerification?: boolean
  /** At-home travel radius (km) — draws a service-zone circle around the point. */
  radiusKm?: number
  /** Existing arrival details (for editing). */
  initialAccessNotes?: AccessNotes
  /**
   * Show the "моя геопозиция" crosshair. Default on — a master pinning their own
   * studio is exactly what it is for.
   *
   * OFF in the admin console: an operator correcting someone else's address has
   * no use for their own coordinates, and the button would ask the operator for
   * a geolocation permission on every visit for nothing. The admin host also
   * ships `Permissions-Policy: geolocation=()`, so leaving it visible would give
   * a control that can only ever fail.
   */
  showGeolocate?: boolean
  /** Fired ONLY when the user confirms — panning alone never commits. */
  onChange: (result: MasterAddressResult) => void
}

/**
 * Map-centric address picker for masters (Uber/Я.Go/Самокат pattern): map up
 * front with a fixed centre pin; the user pans the map under it (or searches /
 * taps / geolocates) and the address resolves on settle. A live PREVIEW updates
 * as they pan; the value commits only on «Подтвердить». The pan/reverse engine
 * lives in the shared `useMapReverse` hook (also used by the unified picker).
 */
export function MasterAddressPicker({
  value,
  initialCoords,
  cityHint,
  error,
  needsVerification,
  radiusKm,
  initialAccessNotes,
  showGeolocate = true,
  onChange,
}: MasterAddressPickerProps) {
  const [accessNotes, setAccessNotes] = useState<AccessNotes>(initialAccessNotes ?? {})
  const {
    mapRef,
    initialCenter,
    preview,
    ui,
    isRequesting,
    handleSearchChange,
    handleMoveStart,
    handleMoveEnd,
    handleMapTap,
    handleGeolocate,
    handleMapLoad,
    // autoLocate OFF: auto-prompting geolocation on load was both an unsolicited
    // permission prompt and — with live-sync — silently wrote an unconfirmed GPS
    // address into the form (dirtying it). The explicit «моя геопозиция» button
    // keeps geolocation user-initiated.
  } = useMapReverse({ initialAddress: value, initialCoords, cityHint, autoLocate: false })

  // Keep the latest onChange in a ref — the parent passes an inline closure that
  // changes identity every render; depending on it in the live-sync effect would
  // fire on every render instead of only when the address actually changes.
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  })

  const buildResult = useCallback(
    (): MasterAddressResult => ({
      address: preview.address,
      lat: preview.coords?.lat,
      lng: preview.coords?.lng,
      precisionLevel: preview.coords ? preview.precision : 'NONE',
      geoSource: preview.coords ? preview.geoSource : 'MANUAL',
      landmark: preview.landmark,
      fiasId: preview.coords ? preview.fiasId : undefined,
      kladrId: preview.coords ? preview.kladrId : undefined,
      accessNotes,
    }),
    [preview, accessNotes],
  )

  // Live-sync to the parent form as the master types / picks a suggestion / pans
  // the map — so plain «Сохранить» works WITHOUT a separate confirm click
  // (Uber/Booksy single-save pattern). Skip the first render so the initial value
  // echoed back from `value` doesn't dirty the form on mount.
  const mountedRef = useRef(false)
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true
      return
    }
    onChangeRef.current(buildResult())
  }, [buildResult])

  // Explicit confirm — no longer a save gate (live-sync already keeps the form in
  // sync). It commits the current point and gives visible feedback so the master
  // knows the next step is the sticky «Сохранить» bar at the bottom.
  const confirm = useCallback(() => {
    onChangeRef.current(buildResult())
    toast.success('Адрес подтверждён — нажмите «Сохранить», чтобы применить')
  }, [buildResult])

  const hasPoint = preview.coords != null
  const serviceCircle =
    preview.coords && radiusKm && radiusKm > 0 ? { center: preview.coords, radiusKm } : undefined

  return (
    <div className="space-y-2">
      <AddressInput
        value={preview.address}
        onChange={handleSearchChange}
        cityHint={cityHint}
        error={error}
        placeholder="Начните вводить улицу и дом…"
      />

      <div className="relative overflow-hidden rounded-xl border border-border-rest">
        <LazyMapView
          mapRef={mapRef}
          center={initialCenter}
          zoom={initialCoords ? HOUSE_ZOOM : 12}
          interactive
          cooperativeGestures
          centerPin
          centerPinLifted={ui.lifted}
          radiusCircle={serviceCircle}
          onLoad={handleMapLoad}
          onMoveStart={handleMoveStart}
          onMoveEnd={handleMoveEnd}
          onMapClick={handleMapTap}
          className="h-[300px]"
        />

        {showGeolocate && (
          <button
            type="button"
            onClick={handleGeolocate}
            aria-label="Моя геопозиция"
            className="absolute bottom-3 right-3 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-card text-foreground/70 shadow-md transition-colors hover:bg-muted active:scale-95"
          >
            {isRequesting ? <Loader2 size={18} className="animate-spin text-primary" /> : <Crosshair size={18} className="text-primary" />}
          </button>
        )}

        <div className="pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-full bg-foreground/80 px-3 py-1 text-xs font-medium text-background">
          {ui.zoomTooFar ? 'Приблизьте карту, чтобы выбрать дом' : ui.reverseBusy ? 'Определяем адрес…' : 'Двигайте карту, чтобы выбрать точку'}
        </div>
      </div>

      {ui.reverseFailed && (
        <p className="text-xs text-state-warning">
          Не удалось определить адрес по точке — введите его вручную в поле выше.
        </p>
      )}

      {!hasPoint && (preview.address?.length ?? 0) > 0 && (
        <p className="text-xs text-muted-foreground">
          Адрес без точки на карте — мы проверим его вручную. Поставьте точку, чтобы он появился у клиентов сразу.
        </p>
      )}
      {needsVerification && (
        <p className="text-xs text-state-warning">Адрес на проверке — обычно до 1 дня.</p>
      )}

      {/* Arrival details — at-home masters specify apartment / entrance / floor /
          intercom so clients can find them (commits with «Подтвердить»). */}
      <ArrivalDetailsForm value={accessNotes} onChange={setAccessNotes} intent="at_home" defaultOpen={!!initialAccessNotes && Object.keys(initialAccessNotes).length > 0} />

      <button
        type="button"
        onClick={confirm}
        // Only blocked on an empty address. NOT gated on reverseBusy anymore — a
        // stuck reverse-geocode used to freeze this button permanently, and the
        // form is already live-synced, so confirm is feedback-only.
        disabled={!preview.address}
        className={cn(
          'inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition-colors',
          'bg-primary text-white hover:bg-primary/90 active:scale-[0.99]',
          'disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-primary',
        )}
      >
        <MapPin size={16} /> Подтвердить адрес
      </button>
    </div>
  )
}
