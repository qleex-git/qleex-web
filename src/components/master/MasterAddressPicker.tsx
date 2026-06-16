'use client'

import { useCallback, useState } from 'react'
import { Crosshair, MapPin, Loader2 } from 'lucide-react'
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
  } = useMapReverse({ initialAddress: value, initialCoords, cityHint, autoLocate: true })

  const confirm = useCallback(() => {
    onChange({
      address: preview.address,
      lat: preview.coords?.lat,
      lng: preview.coords?.lng,
      precisionLevel: preview.coords ? preview.precision : 'NONE',
      geoSource: preview.coords ? preview.geoSource : 'MANUAL',
      landmark: preview.landmark,
      fiasId: preview.coords ? preview.fiasId : undefined,
      kladrId: preview.coords ? preview.kladrId : undefined,
      accessNotes,
    })
  }, [onChange, preview, accessNotes])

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

        <button
          type="button"
          onClick={handleGeolocate}
          aria-label="Моя геопозиция"
          className="absolute bottom-3 right-3 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-md transition-colors hover:bg-surface-tinted active:scale-95"
        >
          {isRequesting ? <Loader2 size={18} className="animate-spin text-primary" /> : <Crosshair size={18} className="text-primary" />}
        </button>

        <div className="pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-full bg-foreground/80 px-3 py-1 text-[12px] font-medium text-white">
          {ui.zoomTooFar ? 'Приблизьте карту, чтобы выбрать дом' : ui.reverseBusy ? 'Определяем адрес…' : 'Двигайте карту, чтобы выбрать точку'}
        </div>
      </div>

      {ui.reverseFailed && (
        <p className="text-[12px] text-amber-600">
          Не удалось определить адрес по точке — введите его вручную в поле выше.
        </p>
      )}

      {!hasPoint && (preview.address?.length ?? 0) > 0 && (
        <p className="text-[12px] text-muted-foreground">
          Адрес без точки на карте — мы проверим его вручную. Поставьте точку, чтобы он появился у клиентов сразу.
        </p>
      )}
      {needsVerification && (
        <p className="text-[12px] text-amber-600">Адрес на проверке — обычно до 1 дня.</p>
      )}

      {/* Arrival details — at-home masters specify apartment / entrance / floor /
          intercom so clients can find them (commits with «Подтвердить»). */}
      <ArrivalDetailsForm value={accessNotes} onChange={setAccessNotes} intent="at_home" defaultOpen={!!initialAccessNotes && Object.keys(initialAccessNotes).length > 0} />

      <button
        type="button"
        onClick={confirm}
        // Block a blank confirm + confirm-while-resolving (mirrors the unified picker).
        disabled={!preview.address || ui.reverseBusy}
        className={cn(
          'inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-[14px] font-semibold transition-colors',
          'bg-primary text-white hover:bg-primary/90 active:scale-[0.99]',
          'disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-primary',
        )}
      >
        <MapPin size={16} /> Подтвердить адрес
      </button>
    </div>
  )
}
