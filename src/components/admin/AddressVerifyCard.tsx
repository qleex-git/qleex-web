'use client'

import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi, handleStaffError } from '@/lib/admin-api'
import { Button } from '@/components/ui/button'
import { ReasonDialog } from '@/components/admin/ReasonDialog'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import { toast } from 'sonner'
import type { AdminMasterProfile, VerifyAddressBody } from '@/types/admin'
import { MapPin } from 'lucide-react'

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
        (needsVerification ? 'border-state-warning/40 bg-state-warning/5' : 'bg-white')
      }
    >
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold">Адрес</p>
        <span
          className={
            'rounded-full px-2 py-0.5 text-xs font-medium ' +
            (needsVerification ? 'bg-state-warning/15 text-state-warning' : 'bg-green-100 text-green-700')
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
          <Button variant="outline" size="sm" className="rounded-lg h-9 text-xs text-green-600 border-green-200"
            disabled={verify.isPending || !needsVerification}
            onClick={() => setReasonAction('APPROVE')}>
            Подтвердить
          </Button>
          <Button variant="outline" size="sm" className="rounded-lg h-9 text-xs text-red-600 border-red-200"
            disabled={verify.isPending}
            onClick={() => setReasonAction('REJECT')}>
            Отклонить
          </Button>
          <Button variant="outline" size="sm" className="rounded-lg h-9 text-xs"
            disabled={verify.isPending}
            onClick={() => setSnapOpen(true)}>
            Исправить координаты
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
  const [lat, setLat] = useState(profile.latitude != null ? String(profile.latitude) : '')
  const [lng, setLng] = useState(profile.longitude != null ? String(profile.longitude) : '')
  const [reason, setReason] = useState('')

  const latN = Number(lat)
  const lngN = Number(lng)
  const coordsValid = lat.trim() !== '' && lng.trim() !== '' &&
    Number.isFinite(latN) && latN >= -90 && latN <= 90 &&
    Number.isFinite(lngN) && lngN >= -180 && lngN <= 180
  const reasonValid = reason.trim().length >= 5
  const canSubmit = coordsValid && reasonValid && !isPending

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Исправить координаты</DialogTitle>
          <DialogDescription>
            Координаты будут перезаписаны (источник GEOCODER, точность EXACT), адрес помечен подтверждённым.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <label htmlFor="snap-lat" className="text-sm">
              Широта
              <input id="snap-lat" aria-label="Широта"
                className="mt-1 h-10 w-full rounded-lg border border-border-rest px-3 text-sm"
                inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} placeholder="55.7601" />
            </label>
            <label htmlFor="snap-lng" className="text-sm">
              Долгота
              <input id="snap-lng" aria-label="Долгота"
                className="mt-1 h-10 w-full rounded-lg border border-border-rest px-3 text-sm"
                inputMode="decimal" value={lng} onChange={(e) => setLng(e.target.value)} placeholder="37.6089" />
            </label>
          </div>
          <label htmlFor="snap-reason" className="block text-sm">
            Причина
            <textarea id="snap-reason" aria-label="Причина"
              className="mt-1 w-full rounded-lg border border-border-rest p-3 text-sm" rows={3}
              value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Минимум 5 символов" />
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isPending}>Отмена</Button>
          <Button
            disabled={!canSubmit}
            onClick={() => onConfirm({ action: 'SNAP', reason: reason.trim(), latitude: latN, longitude: lngN })}
          >
            Сохранить
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
