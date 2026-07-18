'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Crosshair, MapPin, Loader2 } from 'lucide-react'
import { AddressInput } from '@/components/master/AddressInput'
import { LazyMapView } from '@/components/shared/LazyMapView'
import { useMapReverse, HOUSE_ZOOM } from '@/lib/location/useMapReverse'
import { ArrivalDetailsForm } from './picker/ArrivalDetailsForm'
import { SavedAddressChip } from './SavedAddressChip'
import { QualityScoreBar } from './QualityScoreBar'
import { ArrivalReadinessBadge } from './ArrivalReadinessBadge'
import { useSavedAddresses } from '@/hooks/useSavedAddresses'
import { useRecentAddresses } from '@/stores/useRecentAddresses'
import { useBuildingEntrances } from '@/lib/location/entrances'
import { computeLocationQualityScore } from '@/lib/location/quality'
import {
  trackLocationPickerOpened,
  trackLocationPickerMethod,
  trackLocationPickerConfirmed,
  trackSavedAddressUsed,
  type LocationContext,
  type PickerMethod,
} from '@/lib/location/analytics'
import type { Location as GeoLocation, AccessNotes, PlaceLabel } from '@/lib/location/types'
import { cn } from '@/lib/utils'

/** geoSource → the funnel `PickerMethod` it implies (best-effort at confirm time). */
function methodFromGeoSource(gs: GeoLocation['geoSource']): PickerMethod {
  switch (gs) {
    case 'DADATA': return 'dadata'
    case 'BROWSER': return 'geolocate'
    case 'GEOCODER_REVERSE': return 'drag'
    default: return 'manual'
  }
}

interface AddressPickerProps {
  /** master = business studio · client = saved/recent + private · salon = studio + notes.
   *  Only 'client' and 'salon' are wired in production; master surfaces use
   *  MasterAddressPicker. 'master' is kept for symmetry/tests. */
  mode: 'master' | 'client' | 'salon'
  initial?: Partial<GeoLocation>
  cityHint?: string
  /** Analytics context for the funnel events; omit to disable tracking (tests). */
  context?: LocationContext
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
export function AddressPicker({ mode, initial, cityHint, context, onConfirm, onCancel }: AddressPickerProps) {
  const showSaved = mode === 'client'
  // Only CLIENTS lose arrival details (apartment / entrance / floor / intercom):
  // a client now stores just the address, no personal access data (152-ФЗ
  // minimisation). Everything else is left exactly as before — salon keeps the
  // form, master mode never collected them (so we match on 'salon', NOT
  // `!== 'client'`, which would wrongly switch master mode ON).
  const showAccessNotes = mode === 'salon'
  const arrivalIntent: 'at_home' | 'studio' = mode === 'client' ? 'at_home' : 'studio'

  // Funnel: one open event per picker mount (parity with the legacy LocationPicker).
  useEffect(() => {
    if (context) trackLocationPickerOpened({ context })
  }, [context])

  const initialCoords =
    initial?.lat != null && initial?.lng != null ? { lat: initial.lat, lng: initial.lng } : null

  const {
    mapRef, initialCenter, preview, ui, isRequesting,
    handleSearchChange, handleMoveStart, handleMoveEnd, handleMapTap, handleGeolocate, handleMapLoad,
    setManualName,
  } = useMapReverse({ initialAddress: initial?.displayAddress ?? '', initialCoords, cityHint, autoLocate: true })

  const [accessNotes, setAccessNotes] = useState<AccessNotes>(initial?.accessNotes ?? {})
  // A2 — optional nickname for a client saved address ("Дача").
  const [title, setTitle] = useState(initial?.title ?? '')
  // A5 — tile/style host unreachable → degrade to search-only (no map).
  const [tilesFailed, setTilesFailed] = useState(false)
  const mapLoadedRef = useRef(false)
  const handleLoad = useCallback(() => { mapLoadedRef.current = true; handleMapLoad() }, [handleMapLoad])
  // Only treat an error as fatal if the map never loaded (host down) — ignore
  // transient post-load tile hiccups so we don't blank a working map.
  const handleError = useCallback(() => { if (!mapLoadedRef.current) setTilesFailed(true) }, [])

  // Saved/recent — client only. Hooks are always called (Rules of Hooks); the
  // query just isn't rendered for other modes.
  const saved = useSavedAddresses()
  const recents = useRecentAddresses((s) => s.recents)
  const addRecent = useRecentAddresses((s) => s.add)

  const pickPrefilled = useCallback(
    (
      source: PickerMethod & ('saved' | 'recent'),
      label: PlaceLabel,
      address: string,
      lat?: number,
      lng?: number,
      notes?: AccessNotes,
      meta?: { fiasId?: string; kladrId?: string },
    ) => {
      handleSearchChange(address, lat, lng, meta) // seeds preview (+ canonical ids) + flies the map
      if (notes) setAccessNotes(notes)
      if (context) {
        trackLocationPickerMethod({ method: source, context })
        if (source === 'saved') trackSavedAddressUsed({ label, context })
      }
    },
    [handleSearchChange, context],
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
      title: showSaved ? title.trim() || undefined : undefined,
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
    if (context) {
      trackLocationPickerConfirmed({
        precisionLevel: loc.precisionLevel,
        hasAccessNotes: showAccessNotes && Object.values(accessNotes).some((v) => !!v),
        context,
        method: methodFromGeoSource(loc.geoSource),
      })
    }
    onConfirm(loc)
  }, [preview, accessNotes, showAccessNotes, showSaved, title, mode, initial?.placeLabel, cityHint, context, addRecent, onConfirm])

  const hasPoint = preview.coords != null

  // A1 — OSM building entrances near a resolved house. Only NUMBERED entrances
  // become one-tap chips (unnumbered подъезды aren't actionable). Best-effort:
  // empty (the common case outside big cities) renders nothing.
  const entrancePoint = showAccessNotes && hasPoint && preview.precision === 'EXACT' ? preview.coords : null
  const numberedEntrances = useBuildingEntrances(entrancePoint, showAccessNotes).filter((e) => e.ref)

  // In-picker quality + arrival-readiness feedback (parity with the legacy
  // ConfirmStep) — recomputes as the user edits access notes so they see the
  // score rise before confirming. Especially load-bearing for client addresses,
  // which otherwise have no quality signal anywhere.
  const quality = useMemo(
    () =>
      hasPoint
        ? computeLocationQualityScore({
            precisionLevel: preview.precision,
            geoSource: preview.geoSource,
            accessNotes: showAccessNotes ? accessNotes : null,
            landmark: preview.landmark,
          })
        : null,
    [hasPoint, preview.precision, preview.geoSource, preview.landmark, showAccessNotes, accessNotes],
  )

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
              onClick={() => pickPrefilled('saved', a.label, a.shortAddress ?? a.address, a.latitude, a.longitude, (a.accessNotes ?? undefined) as AccessNotes | undefined, { fiasId: a.fiasId ?? undefined, kladrId: a.kladrId ?? undefined })}
            />
          ))}
          {recents.map((r) => (
            <SavedAddressChip
              key={r.hash}
              label="OTHER"
              address={r.location.shortAddress ?? r.location.displayAddress}
              onClick={() => pickPrefilled(
                'recent', 'OTHER',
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

      {tilesFailed ? (
        // A5 — tile host unreachable: keep the picker usable in search-only mode
        // (DaData suggestions still give coordinates), don't blank the flow.
        <div className="flex h-[120px] flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border-rest bg-surface-tinted/50 px-4 text-center">
          <p className="text-[13px] font-medium text-foreground">Карта временно недоступна</p>
          <p className="text-[12px] text-muted-foreground">Выберите адрес из подсказок выше — он сохранится с координатами.</p>
        </div>
      ) : (
        <div className="relative overflow-hidden rounded-xl border border-border-rest">
          <LazyMapView
            mapRef={mapRef}
            center={initialCenter}
            zoom={initialCoords ? HOUSE_ZOOM : 12}
            interactive
            cooperativeGestures
            centerPin
            centerPinLifted={ui.lifted}
            onLoad={handleLoad}
            onError={handleError}
            onMoveStart={handleMoveStart}
            onMoveEnd={handleMoveEnd}
            onMapClick={handleMapTap}
            className="h-[300px]"
          />
          <button
            type="button"
            onClick={handleGeolocate}
            aria-label="Моя геопозиция"
            className="absolute bottom-3 right-3 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white text-neutral-700 shadow-md transition-colors hover:bg-neutral-100 active:scale-95"
          >
            {isRequesting ? <Loader2 size={18} className="animate-spin text-primary" /> : <Crosshair size={18} className="text-primary" />}
          </button>
          <div className="pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-full bg-foreground/80 px-3 py-1 text-[12px] font-medium text-background">
            {ui.zoomTooFar ? 'Приблизьте карту, чтобы выбрать дом' : ui.reverseBusy ? 'Определяем адрес…' : 'Двигайте карту, чтобы выбрать точку'}
          </div>
        </div>
      )}

      {ui.reverseFailed && hasPoint && (
        // A4 — новостройки: the pin is valid but the geocoder has no address.
        // Let the user name the place; the dropped coords stay routable.
        <div className="space-y-1">
          <p className="text-[12px] text-amber-600">Адрес не найден в справочнике — назовите это место, точку на карте мы сохраним.</p>
          <input
            type="text"
            // Remount on a new no-address point so the uncontrolled value doesn't
            // carry a name forward from the previous bad-geocode pin.
            key={`manual-${preview.coords?.lat.toFixed(4)},${preview.coords?.lng.toFixed(4)}`}
            aria-label="Название места или ориентир"
            defaultValue={preview.address}
            onChange={(e) => setManualName(e.target.value)}
            placeholder="Например, ЖК «Звёздный», корпус 3, вход со двора"
            maxLength={200}
            className="w-full rounded-xl border border-border-rest bg-card px-3.5 py-2.5 text-[14px] outline-none focus:border-primary"
          />
        </div>
      )}
      {ui.reverseFailed && !hasPoint && (
        <p className="text-[12px] text-amber-600">Не удалось определить адрес по точке — поставьте точку на карте.</p>
      )}
      {!hasPoint && (preview.address?.length ?? 0) > 0 && (
        <p className="text-[12px] text-muted-foreground">
          Поставьте точку на карте (двигайте карту или нажмите на дом), чтобы подтвердить адрес.
        </p>
      )}
      {hasPoint && preview.precision === 'AREA' && (
        <p className="text-[12px] text-amber-600">
          Это примерная точка (улица без дома). Перетащите точку на нужный дом, чтобы мастер не искал вас.
        </p>
      )}

      {showAccessNotes && numberedEntrances.length > 0 && (
        <div className="space-y-1.5">
          <span className="text-[12px] font-medium text-text-muted">Подъезды рядом — нажмите, чтобы подставить:</span>
          <div className="flex flex-wrap gap-1.5">
            {numberedEntrances.map((e, i) => (
              <button
                key={`${e.ref}-${i}`}
                type="button"
                onClick={() => setAccessNotes((prev) => ({ ...prev, entrance: e.ref }))}
                aria-pressed={accessNotes.entrance === e.ref}
                className={cn(
                  'rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors',
                  accessNotes.entrance === e.ref
                    ? 'border-primary bg-primary/5 text-primary'
                    : 'border-border-rest bg-card text-foreground hover:bg-surface-tinted',
                )}
              >
                Подъезд {e.ref}
              </button>
            ))}
          </div>
        </div>
      )}

      {showAccessNotes && (
        <ArrivalDetailsForm value={accessNotes} onChange={setAccessNotes} intent={arrivalIntent} defaultOpen={!!initial?.accessNotes} />
      )}

      {showSaved && (
        <div>
          {/* A2 — optional nickname so saved addresses read «Дача» not «ул. …». */}
          <span className="mb-1 block text-[12px] font-medium text-text-muted">Название (необязательно)</span>
          <input
            type="text"
            aria-label="Название адреса"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Например, Дача"
            maxLength={100}
            className="w-full rounded-xl border border-border-rest bg-card px-3.5 py-2.5 text-[14px] outline-none focus:border-primary"
          />
        </div>
      )}

      {/* Quality / arrival-readiness scoring is about access details (entrance,
          apartment) so a master can find the spot — irrelevant for client
          address-only storage, where it would just nag "add entrance" the client
          can't fill. Client precision is guided by the "примерная точка" hint above. */}
      {quality && mode !== 'client' && (
        <div className="space-y-2">
          <ArrivalReadinessBadge state={quality.arrivalReadiness} compact />
          <QualityScoreBar score={quality} />
        </div>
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
          // with no address yet, while a reverse-geocode is still in flight (else the
          // click commits the previous drag position), or with no map point — salon +
          // client saved addresses both require coordinates (backend rejects coord-less).
          disabled={!preview.address || ui.reverseBusy || !hasPoint}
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
