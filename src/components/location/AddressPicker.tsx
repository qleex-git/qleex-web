'use client'

import { useCallback, useState } from 'react'
import { Crosshair, MapPin, Loader2 } from 'lucide-react'
import { AddressInput } from '@/components/master/AddressInput'
import { LazyMapView } from '@/components/shared/LazyMapView'
import { useMapReverse, HOUSE_ZOOM } from '@/lib/location/useMapReverse'
import { ArrivalDetailsForm } from './picker/ArrivalDetailsForm'
import { SavedAddressChip } from './SavedAddressChip'
import { useSavedAddresses } from '@/hooks/useSavedAddresses'
import { useRecentAddresses } from '@/stores/useRecentAddresses'
import type { Location as GeoLocation, AccessNotes } from '@/lib/location/types'
import { cn } from '@/lib/utils'

interface AddressPickerProps {
  /** master = business studio · client = saved/recent + private · salon = studio + notes. */
  mode: 'master' | 'client' | 'salon'
  initial?: Partial<GeoLocation>
  cityHint?: string
  onConfirm: (loc: GeoLocation) => void
  onCancel?: () => void
}

/**
 * Single map-centric address picker for every surface (master / client / salon).
 * Composition over branching: the map + search + confirm core is always present;
 * saved/recent chips (client) and the arrival-details form (client/salon) are
 * optional sections gated by `mode`. Built on the shared `useMapReverse` engine
 * and the drill-down `AddressInput`. The live picker for salon + client-saved
 * addresses (replaced the legacy LocationPicker in the 2026-06 cutover). Master
 * profile/onboarding use the sibling MasterAddressPicker on the same engine.
 */
export function AddressPicker({ mode, initial, cityHint, onConfirm, onCancel }: AddressPickerProps) {
  const showSaved = mode === 'client'
  const showAccessNotes = mode === 'client' || mode === 'salon'
  const arrivalIntent: 'at_home' | 'studio' = mode === 'client' ? 'at_home' : 'studio'

  const initialCoords =
    initial?.lat != null && initial?.lng != null ? { lat: initial.lat, lng: initial.lng } : null

  const {
    mapRef, initialCenter, preview, ui, isRequesting,
    handleSearchChange, handleMoveStart, handleMoveEnd, handleMapTap, handleGeolocate,
  } = useMapReverse({ initialAddress: initial?.displayAddress ?? '', initialCoords, cityHint })

  const [accessNotes, setAccessNotes] = useState<AccessNotes>(initial?.accessNotes ?? {})

  // Saved/recent — client only. Hooks are always called (Rules of Hooks); the
  // query just isn't rendered for other modes.
  const saved = useSavedAddresses()
  const recents = useRecentAddresses((s) => s.recents)
  const addRecent = useRecentAddresses((s) => s.add)

  const pickPrefilled = useCallback(
    (address: string, lat?: number, lng?: number, notes?: AccessNotes, meta?: { fiasId?: string; kladrId?: string }) => {
      handleSearchChange(address, lat, lng, meta) // seeds preview (+ canonical ids) + flies the map
      if (notes) setAccessNotes(notes)
    },
    [handleSearchChange],
  )

  const confirm = useCallback(() => {
    // The dropdown + shortAddress are city-less by design (city is a separate
    // field), but the canonical displayAddress — what public salon/master
    // listings store + what map/2GIS de-dup keys on — should carry the city.
    // Re-attach cityHint unless the text already includes it (manual entry).
    const full =
      cityHint && !preview.address.toLowerCase().includes(cityHint.toLowerCase())
        ? `${cityHint}, ${preview.address}`
        : preview.address
    const loc: GeoLocation = {
      displayAddress: full,
      shortAddress: preview.address,
      lat: preview.coords?.lat,
      lng: preview.coords?.lng,
      precisionLevel: preview.coords ? preview.precision : 'NONE',
      placeLabel: initial?.placeLabel,
      geoSource: preview.coords ? preview.geoSource : 'MANUAL',
      accessNotes: showAccessNotes ? accessNotes : undefined,
      landmarkFallback: preview.landmark,
      fiasId: preview.coords ? preview.fiasId : undefined,
      kladrId: preview.coords ? preview.kladrId : undefined,
      isRouteSafeToOpen: preview.coords != null, // no point → no map route link
      isPubliclyVisible: mode !== 'client', // client addresses never leave the session
    }
    // Recents is a client-only LRU (localStorage). Never seed it from a
    // master/salon confirm — those are public business addresses and would
    // leak into the client's "недавние" chips on the next visit.
    if (preview.coords && mode === 'client') addRecent(loc)
    onConfirm(loc)
  }, [preview, accessNotes, showAccessNotes, mode, initial?.placeLabel, cityHint, addRecent, onConfirm])

  const hasPoint = preview.coords != null

  return (
    <div className="space-y-3">
      {showSaved && (saved.data?.length || recents.length) ? (
        <div className="flex flex-wrap gap-2">
          {saved.data?.map((a) => (
            <SavedAddressChip
              key={a.id}
              label={a.label}
              title={a.title ?? undefined}
              address={a.shortAddress ?? a.address}
              onClick={() => pickPrefilled(a.shortAddress ?? a.address, a.latitude, a.longitude, (a.accessNotes ?? undefined) as AccessNotes | undefined, { fiasId: a.fiasId ?? undefined, kladrId: a.kladrId ?? undefined })}
            />
          ))}
          {recents.map((r) => (
            <SavedAddressChip
              key={r.hash}
              label="OTHER"
              address={r.location.shortAddress ?? r.location.displayAddress}
              onClick={() => pickPrefilled(
                r.location.shortAddress ?? r.location.displayAddress,
                r.location.lat, r.location.lng, r.location.accessNotes,
                { fiasId: r.location.fiasId, kladrId: r.location.kladrId },
              )}
            />
          ))}
        </div>
      ) : null}

      <AddressInput
        value={preview.address}
        onChange={handleSearchChange}
        cityHint={cityHint}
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
        <p className="text-[12px] text-amber-600">Не удалось определить адрес по точке — введите его вручную.</p>
      )}
      {!hasPoint && (preview.address?.length ?? 0) > 0 && (
        <p className="text-[12px] text-muted-foreground">
          Адрес без точки на карте — проверим вручную. Поставьте точку, чтобы он появился сразу.
        </p>
      )}

      {showAccessNotes && (
        <ArrivalDetailsForm value={accessNotes} onChange={setAccessNotes} intent={arrivalIntent} defaultOpen={!!initial?.accessNotes} />
      )}

      <div className="flex gap-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-border-rest px-4 py-3 text-[14px] font-medium text-foreground transition-colors hover:bg-surface-tinted"
          >
            Отмена
          </button>
        )}
        <button
          type="button"
          onClick={confirm}
          // Mirror the legacy picker's `disabled={!pin || resolving}`: block confirm
          // with no address yet, or while a reverse-geocode is still in flight (else
          // the click commits the previous drag position and drops the pending result).
          disabled={!preview.address || ui.reverseBusy}
          className={cn(
            'inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-[14px] font-semibold transition-colors',
            'bg-primary text-white hover:bg-primary/90 active:scale-[0.99]',
            'disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-primary',
          )}
        >
          <MapPin size={16} /> Подтвердить адрес
        </button>
      </div>
    </div>
  )
}
