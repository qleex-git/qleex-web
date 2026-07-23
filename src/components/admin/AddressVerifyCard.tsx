'use client'

import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi, handleStaffError } from '@/lib/admin-api'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { ReasonDialog } from '@/components/admin/ReasonDialog'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import { toast } from 'sonner'
import type { AdminMasterProfile, VerifyAddressBody } from '@/types/admin'
import { MapPin } from 'lucide-react'
import { MasterAddressPicker, type MasterAddressResult } from '@/components/master/MasterAddressPicker'

/**
 * In-profile address card + verification actions (APPROVE / REJECT / SNAP).
 * Replaces the standalone /master-addresses queue page — same SnapDialog,
 * same `verifyMasterAddress` endpoint. Highlights yellow when the address still
 * needs verification so the admin can confirm it right here.
 */
export function AddressVerifyCard({
  masterId,
  profile,
  canModerate,
}: {
  masterId: string
  profile: AdminMasterProfile
  canModerate: boolean
}) {
  const qc = useQueryClient()
  const [reasonAction, setReasonAction] = useState<'APPROVE' | 'REJECT' | null>(null)
  const [snapOpen, setSnapOpen] = useState(false)

  const needsVerification = profile.addressVerification === 'NEEDS_VERIFICATION'

  const verify = useMutation({
    mutationFn: (body: VerifyAddressBody) => adminApi.verifyMasterAddress(masterId, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'user'] })
      toast.success('Статус адреса обновлён')
      setReasonAction(null)
      setSnapOpen(false)
    },
    onError: (err) => { handleStaffError(err); setReasonAction(null); setSnapOpen(false) },
  })

  return (
    <div
      className={
        'rounded-2xl border p-5 space-y-3 ' +
        (needsVerification ? 'border-state-warning/40 bg-state-warning/5' : 'bg-card')
      }
    >
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold">Адрес</p>
        <span
          className={
            'rounded-full px-2 py-0.5 text-xs font-medium ' +
            (needsVerification ? 'bg-state-warning/15 text-state-warning' : 'bg-state-success/15 text-state-success')
          }
        >
          {needsVerification ? 'Нужно подтвердить' : 'Подтверждён'}
        </span>
      </div>

      <div className="space-y-1 text-sm">
        <p>{profile.address || '— без адреса —'}</p>
        {profile.shortAddress && <p className="text-xs text-text-muted">{profile.shortAddress}</p>}
        {profile.landmark && <p className="text-xs text-text-muted">Ориентир: {profile.landmark}</p>}
        <p className="inline-flex items-center gap-1 text-xs text-text-muted">
          <MapPin size={12} />
          {profile.latitude != null ? `${profile.latitude}, ${profile.longitude}` : 'нет координат'}
          {' · '}{profile.geoSource ?? '—'} · {profile.precisionLevel}
        </p>
        {profile.serviceRadiusKm != null && (
          <p className="text-xs text-text-muted">Выезд: радиус {profile.serviceRadiusKm} км</p>
        )}
      </div>

      {canModerate && (
        <div className="flex flex-wrap gap-2 pt-1">
          <Button variant="outline" size="sm" className="rounded-lg h-9 text-xs text-state-success border-state-success/30"
            disabled={verify.isPending || !needsVerification}
            onClick={() => setReasonAction('APPROVE')}>
            Подтвердить
          </Button>
          <Button variant="outline" size="sm" className="rounded-lg h-9 text-xs text-state-error border-state-error/30"
            disabled={verify.isPending}
            onClick={() => setReasonAction('REJECT')}>
            Отклонить
          </Button>
          <Button variant="outline" size="sm" className="rounded-lg h-9 text-xs"
            disabled={verify.isPending}
            onClick={() => setSnapOpen(true)}>
            Исправить адрес
          </Button>
        </div>
      )}

      <ReasonDialog
        open={reasonAction !== null}
        onOpenChange={(v) => { if (!v) setReasonAction(null) }}
        title={reasonAction === 'REJECT' ? 'Отклонить адрес' : 'Подтвердить адрес'}
        description={reasonAction === 'REJECT'
          ? 'Адрес останется в очереди; причина попадёт в аудит. Свяжитесь с мастером отдельно.'
          : 'Адрес будет помечен подтверждённым. Это действие будет записано в аудит.'}
        actionLabel={reasonAction === 'REJECT' ? 'Отклонить' : 'Подтвердить'}
        actionVariant={reasonAction === 'REJECT' ? 'destructive' : 'default'}
        isPending={verify.isPending}
        onConfirm={(reason) => {
          if (reasonAction) verify.mutate({ action: reasonAction, reason })
        }}
      />

      {snapOpen && (
        <SnapDialog
          profile={profile}
          isPending={verify.isPending}
          onClose={() => setSnapOpen(false)}
          onConfirm={(body) => verify.mutate(body)}
        />
      )}
    </div>
  )
}

function SnapDialog({
  profile, isPending, onClose, onConfirm,
}: {
  profile: AdminMasterProfile
  isPending: boolean
  onClose: () => void
  onConfirm: (body: VerifyAddressBody) => void
}) {
  // The picker live-syncs its result (address + point) on every edit/confirm.
  const [picked, setPicked] = useState<MasterAddressResult | null>(null)
  const [reason, setReason] = useState('')

  const lat = picked?.lat
  const lng = picked?.lng
  // SNAP requires real coordinates (backend rejects null lat/lng).
  const coordsValid =
    lat != null && lng != null &&
    Number.isFinite(lat) && lat >= -90 && lat <= 90 &&
    Number.isFinite(lng) && lng >= -180 && lng <= 180
  const addressValid = (picked?.address?.trim().length ?? 0) > 0
  const reasonValid = reason.trim().length >= 5
  const canSubmit = coordsValid && addressValid && reasonValid && !isPending

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose() }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Исправить адрес</DialogTitle>
          <DialogDescription>
            Найдите адрес и поставьте точку на карте. Адрес и координаты будут перезаписаны
            (источник GEOCODER, точность EXACT) и помечены подтверждёнными.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <MasterAddressPicker
            // No "моя геопозиция" here: the operator is correcting SOMEONE
            // ELSE'S address, so their own position is meaningless — and the
            // admin host denies geolocation outright, so the control could only
            // ever fail while prompting for a permission we do not want.
            showGeolocate={false}
            value={profile.address ?? ''}
            initialCoords={profile.latitude != null && profile.longitude != null
              ? { lat: profile.latitude, lng: profile.longitude }
              : null}
            cityHint={profile.city || undefined}
            onChange={setPicked}
          />
          {/* role="status" (polite), NOT aria-invalid: the address the operator
              typed is not wrong, it is merely not yet pinned. The picker is a
              composite widget with no single control to mark invalid, so the
              blocking condition is announced instead of attached. */}
          {!coordsValid && (picked?.address?.length ?? 0) > 0 && (
            <p role="status" className="text-xs text-state-warning">Поставьте точку на карте — для сохранения нужны координаты.</p>
          )}
          {/* The control IS nested and IS matched by htmlFor; jsx-a11y only
              recognises lowercase intrinsic elements, so <Textarea> reads as
              "no control". Same waiver everywhere the primitive replaced a raw
              <textarea> inside a <label>. */}
          {/* eslint-disable-next-line jsx-a11y/label-has-for */}
          <label htmlFor="snap-reason" className="block text-sm">
            Причина <span className="text-state-error" aria-hidden>*</span>
            <Textarea id="snap-reason" aria-label="Причина"
              // Conditional on the hint actually rendering — a permanent pointer
              // at an element that only sometimes exists is a dangling reference.
              aria-describedby={coordsValid && addressValid && !reasonValid ? 'snap-reason-hint' : undefined}
              className="mt-1" rows={3}
              value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Минимум 5 символов" />
          </label>
          {/* Make the disabled «Сохранить» self-explanatory. After «Подтвердить адрес» the picker toasts
              "нажмите Сохранить", but a SNAP override also needs an audit reason — without this hint the
              greyed-out Save button (address already confirmed) reads as a bug. */}
          {coordsValid && addressValid && !reasonValid && (
            <p id="snap-reason-hint" className="text-xs text-state-warning">
              Укажите причину (минимум 5 символов), чтобы сохранить — действие попадёт в аудит.
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isPending}>Отмена</Button>
          <Button
            disabled={!canSubmit}
            onClick={() => {
              if (lat == null || lng == null) return
              onConfirm({
                action: 'SNAP',
                reason: reason.trim(),
                latitude: lat,
                longitude: lng,
                address: picked?.address?.trim() || undefined,
              })
            }}
          >
            Сохранить
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
