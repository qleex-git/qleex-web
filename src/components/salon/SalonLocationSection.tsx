'use client'

import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { MapPin, Pencil } from 'lucide-react'
import { toast } from 'sonner'
import { salonsApi } from '@/lib/api'
import type { Salon } from '@/types/api'
import type { AccessNotes, Location } from '@/lib/location/types'
import { LocationCard } from '@/components/location/LocationCard'
import { LocationPicker } from '@/components/location/LocationPicker'
import { QualityScoreBar } from '@/components/location/QualityScoreBar'
import { SalonExternalMapLinks } from './SalonExternalMapLinks'
import { readinessForLocation } from '@/lib/location/arrival-readiness'
import { computeLocationQualityScore } from '@/lib/location/quality'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { handleMutationError } from '@/lib/handle-mutation-error'

interface SalonLocationSectionProps {
  salon: Salon
}

/**
 * Location block for `/master/salon` — shows the current address via
 * LocationCard with an inline edit button. Opens LocationPicker in a
 * dialog; on confirm, issues `PUT /app/salons/me` through `salonsApi`
 * and invalidates the `['salon', 'me']` query.
 *
 * Preset: `precisionLevel = EXACT` (salons are public businesses) with
 * access-notes expanded by default — for salons the notes describe the
 * entrance / parking / which floor, and those matter for every visitor.
 */
export function SalonLocationSection({ salon }: SalonLocationSectionProps) {
  const [editing, setEditing] = useState(false)
  const queryClient = useQueryClient()

  const update = useMutation({
    mutationFn: async (data: Parameters<typeof salonsApi.update>[0]) => {
      const res = await salonsApi.update(data)
      return res.data.data!
    },
    onSuccess: () => {
      toast.success('Адрес салона обновлён')
      queryClient.invalidateQueries({ queryKey: ['salon', 'me'] })
      queryClient.invalidateQueries({ queryKey: ['salon'] })
      setEditing(false)
    },
    onError: (err) => handleMutationError(err),
  })

  const location = salonToLocation(salon)
  const readiness = location ? readinessForLocation(location, true) : undefined
  // Optimistic quality score + suggestions — same helper as the
  // LocationPicker Step 3, so the owner sees a matching number here and
  // in the edit dialog. listingConsistency stays null on the client (we
  // don't know phone/hours); the full Yandex-ready grade appears in
  // `/admin/location-quality`.
  const quality = location
    ? computeLocationQualityScore({
        precisionLevel: location.precisionLevel,
        geoSource: location.geoSource,
        accessNotes: location.accessNotes,
        landmark: location.landmarkFallback,
        confidence: salon.confidence,
        geoUpdatedAt: salon.geoUpdatedAt,
      })
    : null

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold">
          <MapPin size={16} className="text-primary" /> Адрес салона
        </h2>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="inline-flex items-center gap-1.5 rounded-full border border-border-rest bg-white px-3 py-1.5 text-[12px] font-medium text-foreground transition-colors hover:bg-surface-tinted"
        >
          <Pencil size={12} /> {location ? 'Изменить' : 'Добавить адрес'}
        </button>
      </div>

      {location ? (
        <>
          <LocationCard
            location={location}
            context="salon_onboarding"
            entityType="salon"
            entityId={salon.id as string | undefined}
            arrivalReadiness={readiness}
            compact
          />
          {quality && <QualityScoreBar score={quality} />}
          {salon.id && (
            <div className="mt-1">
              <p className="mb-2 text-[12px] text-text-muted">
                Поделитесь салоном на внешних картах — клиенты увидят ваш листинг:
              </p>
              <SalonExternalMapLinks salonId={salon.id as string} />
            </div>
          )}
        </>
      ) : (
        <p className="rounded-xl border border-dashed border-border-rest bg-surface-tinted/50 p-4 text-center text-[13px] text-text-muted">
          Адрес салона не указан. Клиенты видят салон в каталоге только с адресом.
        </p>
      )}

      <Dialog open={editing} onOpenChange={(o) => !o && setEditing(false)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Адрес салона</DialogTitle>
          </DialogHeader>
          <LocationPicker
            context="salon_onboarding"
            askArrivalNotes
            arrivalIntent="studio"
            initial={location ?? { precisionLevel: 'EXACT', placeLabel: 'SALON' }}
            onConfirm={(loc) => {
              if (loc.lat == null || loc.lng == null || !loc.displayAddress) {
                toast.error('Сначала выберите адрес с координатами')
                return
              }
              update.mutate({
                address: loc.displayAddress,
                shortAddress: loc.shortAddress,
                city: salon.city ?? undefined,
                latitude: loc.lat,
                longitude: loc.lng,
                precisionLevel: loc.precisionLevel,
                geoSource: mapGeoSource(loc.geoSource),
                accessNotes: loc.accessNotes as Record<string, unknown> | undefined,
                landmark: loc.landmarkFallback,
              })
            }}
            onCancel={() => setEditing(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}

/** Map a Salon row to the picker/display Location shape. */
function salonToLocation(salon: Salon): Location | null {
  if (!salon.address) return null
  return {
    displayAddress: salon.address,
    shortAddress: salon.shortAddress ?? undefined,
    lat: salon.latitude ?? undefined,
    lng: salon.longitude ?? undefined,
    precisionLevel: salon.precisionLevel ?? 'EXACT',
    placeLabel: 'SALON',
    geoSource: mapGeoSourceFromBackend(salon.geoSource),
    accessNotes: (salon.accessNotes ?? undefined) as AccessNotes | undefined,
    landmarkFallback: salon.landmark ?? undefined,
    isRouteSafeToOpen: salon.latitude != null && salon.longitude != null,
    isPubliclyVisible: true,
  }
}

/**
 * Backend enum → frontend GeoSource. The backend's `GeoSource` is a
 * narrower set (MANUAL/BROWSER/GEOCODER/IMPORT) than the frontend's;
 * we lossy-map to the closest match.
 */
function mapGeoSourceFromBackend(source: Salon['geoSource']): Location['geoSource'] {
  switch (source) {
    case 'GEOCODER':
      return 'DADATA'
    case 'BROWSER':
      return 'BROWSER'
    case 'IMPORT':
      return 'IMPORT'
    case 'MANUAL':
    default:
      return 'MANUAL'
  }
}

function mapGeoSource(source: Location['geoSource']): 'MANUAL' | 'BROWSER' | 'GEOCODER' | 'IMPORT' {
  switch (source) {
    case 'DADATA':
    case 'GEOCODER_REVERSE':
      return 'GEOCODER'
    case 'BROWSER':
      return 'BROWSER'
    case 'IMPORT':
      return 'IMPORT'
    case 'ADMIN_OVERRIDE':
    case 'MANUAL':
    default:
      return 'MANUAL'
  }
}
