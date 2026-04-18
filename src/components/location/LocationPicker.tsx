'use client'

import { useState, useCallback, useEffect } from 'react'
import { Search, Navigation, MapPin, Check, ChevronLeft, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import type { Location, LatLng, AccessNotes, GeoSource } from '@/lib/location/types'
import type { LocationContext, PickerMethod } from '@/lib/location/analytics'
import {
  trackLocationPickerOpened,
  trackLocationPickerMethod,
  trackLocationPickerConfirmed,
} from '@/lib/location/analytics'
import { useCurrentLocation } from '@/lib/location/geolocation'
import {
  searchAddress,
  reverseGeocode,
  landmarkFromSuggestion,
  isHighConfidence,
  type AddressSuggestion,
} from '@/lib/location/geocoding'
import { LazyMapView } from '@/components/shared/LazyMapView'
import { ArrivalDetailsForm } from './picker/ArrivalDetailsForm'

type Step = 'choose' | 'search' | 'map' | 'confirm'

interface LocationPickerProps {
  /** Initial seed — prefill when editing an existing location. */
  initial?: Partial<Location>
  /** Called when user confirms a complete Location. */
  onConfirm: (loc: Location) => void
  /** Called when user cancels (back out without saving). */
  onCancel?: () => void
  context: LocationContext
  /** Show the arrival-notes accordion in the confirm step. */
  askArrivalNotes?: boolean
  arrivalIntent?: 'at_home' | 'studio'
  /** Default map center when user drops a pin with no prior coords. */
  defaultCenter?: LatLng
  className?: string
}

const DEFAULT_CENTER: LatLng = { lat: 55.7558, lng: 37.6173 } // Moscow

/**
 * Three-step address picker: method chooser → refine → confirm.
 * Used on master/salon onboarding, client "мои адреса", and any future
 * surface that collects a trusted Location. Emits a full `Location` object
 * so the caller doesn't reshape fields.
 */
export function LocationPicker({
  initial,
  onConfirm,
  onCancel,
  context,
  askArrivalNotes = false,
  arrivalIntent = 'studio',
  defaultCenter = DEFAULT_CENTER,
  className,
}: LocationPickerProps) {
  const [step, setStep] = useState<Step>(
    initial?.displayAddress || initial?.lat != null ? 'confirm' : 'choose',
  )
  const [method, setMethod] = useState<PickerMethod>('dadata')
  const [draft, setDraft] = useState<Partial<Location>>(initial ?? {})
  const [accessNotes, setAccessNotes] = useState<AccessNotes>(initial?.accessNotes ?? {})

  useEffect(() => {
    trackLocationPickerOpened({ context })
  }, [context])

  const chooseMethod = useCallback(
    (m: PickerMethod) => {
      setMethod(m)
      trackLocationPickerMethod({ method: m, context })
      if (m === 'dadata') setStep('search')
      else if (m === 'drag') setStep('map')
      else if (m === 'geolocate') setStep('map') // handled inside map step with auto-geolocate
    },
    [context],
  )

  const handleDadataSelect = useCallback((s: AddressSuggestion) => {
    const lat = s.data?.geo_lat ? parseFloat(s.data.geo_lat) : undefined
    const lng = s.data?.geo_lon ? parseFloat(s.data.geo_lon) : undefined
    const landmark = landmarkFromSuggestion(s)
    setDraft({
      displayAddress: s.value,
      shortAddress: s.value.split(',').slice(0, 2).join(',').trim(),
      lat,
      lng,
      precisionLevel: lat != null && lng != null ? 'EXACT' : 'NONE',
      geoSource: 'DADATA',
      landmarkFallback: landmark,
      isRouteSafeToOpen: lat != null && lng != null,
      isPubliclyVisible: true,
    })
    setStep('confirm')
  }, [])

  const handlePinDropped = useCallback(async (p: LatLng, source: GeoSource) => {
    const suggestion = await reverseGeocode(p)
    const landmark = landmarkFromSuggestion(suggestion)
    const confidence = isHighConfidence(suggestion)
    setDraft({
      displayAddress: suggestion?.value ?? 'Неизвестный адрес',
      lat: p.lat,
      lng: p.lng,
      precisionLevel: confidence ? 'EXACT' : 'AREA',
      geoSource: source,
      landmarkFallback: landmark,
      isRouteSafeToOpen: true,
      isPubliclyVisible: true,
    })
    setStep('confirm')
  }, [])

  const handleConfirm = useCallback(() => {
    const loc: Location = {
      displayAddress: draft.displayAddress ?? '',
      shortAddress: draft.shortAddress,
      lat: draft.lat,
      lng: draft.lng,
      precisionLevel: draft.precisionLevel ?? 'NONE',
      placeLabel: draft.placeLabel,
      geoSource: draft.geoSource ?? 'MANUAL',
      accessNotes: Object.keys(accessNotes).length > 0 ? accessNotes : undefined,
      landmarkFallback: draft.landmarkFallback,
      isRouteSafeToOpen: draft.lat != null && draft.lng != null,
      isPubliclyVisible: draft.isPubliclyVisible ?? true,
    }
    trackLocationPickerConfirmed({
      precisionLevel: loc.precisionLevel,
      hasAccessNotes: !!loc.accessNotes,
      context,
      method,
    })
    onConfirm(loc)
  }, [draft, accessNotes, context, method, onConfirm])

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {step === 'choose' && <ChooseMethodStep onChoose={chooseMethod} />}
      {step === 'search' && (
        <SearchStep
          initialQuery={draft.displayAddress ?? ''}
          onSelect={handleDadataSelect}
          onBack={() => setStep('choose')}
        />
      )}
      {step === 'map' && (
        <MapStep
          initialCenter={{ lat: draft.lat ?? defaultCenter.lat, lng: draft.lng ?? defaultCenter.lng }}
          initialPin={draft.lat != null && draft.lng != null ? { lat: draft.lat, lng: draft.lng } : null}
          autoGeolocate={method === 'geolocate'}
          onDropped={handlePinDropped}
          onBack={() => setStep('choose')}
        />
      )}
      {step === 'confirm' && (
        <ConfirmStep
          draft={draft as Location}
          accessNotes={accessNotes}
          onAccessNotesChange={setAccessNotes}
          onConfirm={handleConfirm}
          onBack={() => setStep('choose')}
          askArrivalNotes={askArrivalNotes}
          arrivalIntent={arrivalIntent}
          onCancel={onCancel}
        />
      )}
    </div>
  )
}

// ─── Step 1: Choose Method ───────────────────────────────────────────

function ChooseMethodStep({ onChoose }: { onChoose: (m: PickerMethod) => void }) {
  return (
    <div className="space-y-2">
      <MethodButton icon={Search} label="Ввести адрес" onClick={() => onChoose('dadata')} />
      <MethodButton
        icon={Navigation}
        label="Моя геолокация"
        onClick={() => onChoose('geolocate')}
      />
      <MethodButton icon={MapPin} label="Выбрать на карте" onClick={() => onChoose('drag')} />
    </div>
  )
}

function MethodButton({
  icon: Icon,
  label,
  onClick,
}: {
  icon: React.ComponentType<{ size?: number; className?: string }>
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-xl border border-border-rest bg-white px-4 py-3.5 text-left transition-colors hover:bg-surface-tinted active:scale-[0.99]"
    >
      <Icon size={18} className="text-primary" />
      <span className="text-[14px] font-medium text-foreground">{label}</span>
    </button>
  )
}

// ─── Step 2a: Search (DaData autocomplete) ───────────────────────────

function SearchStep({
  initialQuery,
  onSelect,
  onBack,
}: {
  initialQuery: string
  onSelect: (s: AddressSuggestion) => void
  onBack: () => void
}) {
  const [query, setQuery] = useState(initialQuery)
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([])
  const [loading, setLoading] = useState(false)

  const tooShort = query.trim().length < 3

  useEffect(() => {
    if (tooShort) return
    const ctrl = new AbortController()
    const timer = window.setTimeout(() => {
      setLoading(true)
      searchAddress(query, { signal: ctrl.signal })
        .then(setSuggestions)
        .finally(() => setLoading(false))
    }, 250)
    return () => {
      ctrl.abort()
      window.clearTimeout(timer)
    }
  }, [query, tooShort])

  const visibleSuggestions = tooShort ? [] : suggestions

  return (
    <div className="space-y-3">
      <StepHeader title="Введите адрес" onBack={onBack} />
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
        <input
          autoFocus
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Улица, дом"
          className="w-full rounded-xl border border-border-rest bg-white py-3 pl-9 pr-3 text-[14px] focus:outline-none focus:ring-1 focus:ring-primary/20"
        />
        {loading && (
          <Loader2 size={14} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-text-muted" />
        )}
      </div>
      {visibleSuggestions.length > 0 && (
        <ul className="divide-y divide-border-rest rounded-xl border border-border-rest bg-white">
          {visibleSuggestions.map((s, i) => (
            <li key={`${s.value}-${i}`}>
              <button
                type="button"
                onClick={() => onSelect(s)}
                className="flex w-full items-start gap-2 px-3 py-2.5 text-left hover:bg-surface-tinted"
              >
                <MapPin size={14} className="mt-0.5 shrink-0 text-text-muted" />
                <span className="text-[13px] text-foreground">{s.value}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ─── Step 2b: Map (drag pin or geolocate) ────────────────────────────

function MapStep({
  initialCenter,
  initialPin,
  autoGeolocate,
  onDropped,
  onBack,
}: {
  initialCenter: LatLng
  initialPin: LatLng | null
  autoGeolocate: boolean
  onDropped: (p: LatLng, source: GeoSource) => void
  onBack: () => void
}) {
  const [pin, setPin] = useState<LatLng | null>(initialPin)
  const [resolving, setResolving] = useState(false)
  const { request, error, isRequesting } = useCurrentLocation()

  useEffect(() => {
    if (!autoGeolocate || pin) return
    void request().then((coords) => {
      if (coords) setPin(coords)
    })
  }, [autoGeolocate, pin, request])

  useEffect(() => {
    if (error) toast.error(error.message)
  }, [error])

  const handleConfirm = useCallback(async () => {
    if (!pin) return
    setResolving(true)
    const source: GeoSource = autoGeolocate ? 'BROWSER' : 'GEOCODER_REVERSE'
    try {
      await onDropped(pin, source)
    } finally {
      setResolving(false)
    }
  }, [pin, autoGeolocate, onDropped])

  return (
    <div className="space-y-3">
      <StepHeader title="Отметьте точку на карте" onBack={onBack} />
      <div className="relative overflow-hidden rounded-2xl border border-border-rest" style={{ height: 320 }}>
        <LazyMapView
          center={pin ?? initialCenter}
          zoom={14}
          markers={pin ? [{ id: 'draft', lat: pin.lat, lng: pin.lng }] : []}
          interactive
        />
        {isRequesting && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/60">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        )}
        {/* Crosshair for drag-to-place — click on map moves pin */}
      </div>
      <p className="text-[12px] text-text-muted">
        {pin
          ? 'Нажмите «Подтвердить», чтобы уточнить адрес.'
          : 'Приблизьте карту и нажмите в нужной точке.'}
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={!pin || resolving}
          onClick={handleConfirm}
          className="flex-1 rounded-full bg-primary py-3 text-[14px] font-semibold text-white transition-colors hover:bg-primary/90 disabled:opacity-40"
        >
          {resolving ? 'Определяем адрес…' : 'Подтвердить точку'}
        </button>
      </div>
    </div>
  )
}

// ─── Step 3: Confirm ─────────────────────────────────────────────────

function ConfirmStep({
  draft,
  accessNotes,
  onAccessNotesChange,
  onConfirm,
  onBack,
  askArrivalNotes,
  arrivalIntent,
  onCancel,
}: {
  draft: Location
  accessNotes: AccessNotes
  onAccessNotesChange: (n: AccessNotes) => void
  onConfirm: () => void
  onBack: () => void
  askArrivalNotes: boolean
  arrivalIntent: 'at_home' | 'studio'
  onCancel?: () => void
}) {
  return (
    <div className="space-y-3">
      <StepHeader title="Проверьте адрес" onBack={onBack} />
      <div className="rounded-xl border border-border-rest bg-white p-3">
        <div className="flex items-start gap-2">
          <MapPin size={16} className="mt-0.5 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="break-words text-[14px] font-medium text-foreground">{draft.displayAddress}</p>
            {draft.landmarkFallback && (
              <p className="mt-0.5 text-[12px] text-text-muted">{draft.landmarkFallback}</p>
            )}
          </div>
        </div>
      </div>
      {askArrivalNotes && (
        <ArrivalDetailsForm
          value={accessNotes}
          onChange={onAccessNotesChange}
          intent={arrivalIntent}
        />
      )}
      <div className="flex gap-2 pt-1">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 rounded-full border border-border-rest bg-white py-3 text-[14px] font-medium text-foreground"
          >
            Отмена
          </button>
        )}
        <button
          type="button"
          onClick={onConfirm}
          className="flex-1 rounded-full bg-primary py-3 text-[14px] font-semibold text-white transition-colors hover:bg-primary/90"
        >
          <span className="inline-flex items-center justify-center gap-1.5">
            <Check size={16} /> Подтвердить
          </span>
        </button>
      </div>
    </div>
  )
}

function StepHeader({ title, onBack }: { title: string; onBack?: () => void }) {
  return (
    <div className="flex items-center gap-2">
      {onBack && (
        <button type="button" onClick={onBack} className="rounded-full p-1.5 text-text-muted hover:bg-surface-tinted">
          <ChevronLeft size={16} />
        </button>
      )}
      <h3 className="text-[14px] font-semibold text-foreground">{title}</h3>
    </div>
  )
}
