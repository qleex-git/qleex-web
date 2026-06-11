'use client'

import { Suspense, useState } from 'react'
import { useFilterParams, numberCodec } from '@/hooks/useFilterParams'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi, handleStaffError } from '@/lib/admin-api'
import { Button } from '@/components/ui/button'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { ReasonDialog } from '@/components/admin/ReasonDialog'
import { PageHeader } from '@/components/layout/PageHeader'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth'
import { canModeratePortfolio } from '@/lib/permissions'
import type { AdminMasterAddress, VerifyAddressBody } from '@/types/admin'
import { MapPin } from 'lucide-react'

type ReasonTarget = { masterId: string; action: 'APPROVE' | 'REJECT' }

function AdminMasterAddressesContent() {
  const { filters, setFilter } = useFilterParams({ codecs: { page: numberCodec(0) } })
  const page = filters.page
  const qc = useQueryClient()
  const actor = useAuthStore((s) => s.user)
  const canModerate = canModeratePortfolio(actor?.role ?? '')

  const [reasonTarget, setReasonTarget] = useState<ReasonTarget | null>(null)
  const [snapTarget, setSnapTarget] = useState<AdminMasterAddress | null>(null)

  const { data: rows, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'master-addresses', page],
    queryFn: () => adminApi.listMasterAddresses(page, 50, 'NEEDS_VERIFICATION').then((r) => r.data.data ?? []),
  })

  const verify = useMutation({
    mutationFn: ({ masterId, body }: { masterId: string; body: VerifyAddressBody }) =>
      adminApi.verifyMasterAddress(masterId, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'master-addresses'] })
      toast.success('Статус обновлён')
      setReasonTarget(null)
      setSnapTarget(null)
    },
    onError: (err) => { handleStaffError(err); setReasonTarget(null); setSnapTarget(null) },
  })

  if (isError && !rows) return <QueryErrorCard onRetry={() => void refetch()} />

  return (
    <div className="space-y-4">
      <PageHeader title="Адреса на проверке" description="Адреса мастеров, введённые вручную или без точных координат" />

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-28 w-full rounded-2xl motion-shimmer" />)}
        </div>
      ) : rows && rows.length > 0 ? (
        <div className="space-y-3">
          {rows.map((row) => (
            <div key={row.masterId} className="rounded-2xl border bg-white p-4 space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium truncate">{row.masterDisplayName}</p>
                  <p className="text-sm text-text-muted truncate">{row.address || '— без адреса —'}</p>
                  {row.shortAddress && <p className="text-xs text-text-muted truncate">{row.shortAddress}</p>}
                  {row.landmark && <p className="text-xs text-text-muted truncate">Ориентир: {row.landmark}</p>}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1 text-xs text-text-muted">
                  {row.city && <span>{row.city}</span>}
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={12} />{row.latitude != null ? 'есть координаты' : 'нет координат'}
                  </span>
                  <span>{row.geoSource ?? '—'} · {row.precisionLevel}</span>
                </div>
              </div>
              {canModerate && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button variant="outline" size="sm" className="rounded-lg h-9 text-xs text-green-600 border-green-200"
                    disabled={verify.isPending}
                    onClick={() => setReasonTarget({ masterId: row.masterId, action: 'APPROVE' })}>
                    Подтвердить
                  </Button>
                  <Button variant="outline" size="sm" className="rounded-lg h-9 text-xs text-red-600 border-red-200"
                    disabled={verify.isPending}
                    onClick={() => setReasonTarget({ masterId: row.masterId, action: 'REJECT' })}>
                    Отклонить
                  </Button>
                  <Button variant="outline" size="sm" className="rounded-lg h-9 text-xs"
                    disabled={verify.isPending}
                    onClick={() => setSnapTarget(row)}>
                    Исправить координаты
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="py-12 text-center text-text-muted">Очередь пуста — все адреса проверены</div>
      )}

      {rows && rows.length > 0 && (
        <div className="flex justify-center gap-2">
          <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setFilter('page', Math.max(0, page - 1))}>Назад</Button>
          <span className="flex items-center text-sm text-text-muted">Страница {page + 1}</span>
          <Button variant="outline" size="sm" disabled={rows.length < 50} onClick={() => setFilter('page', page + 1)}>Далее</Button>
        </div>
      )}

      <ReasonDialog
        open={reasonTarget !== null}
        onOpenChange={(v) => { if (!v) setReasonTarget(null) }}
        title={reasonTarget?.action === 'REJECT' ? 'Отклонить адрес' : 'Подтвердить адрес'}
        description={reasonTarget?.action === 'REJECT'
          ? 'Адрес останется в очереди; причина попадёт в аудит. Свяжитесь с мастером отдельно.'
          : 'Адрес будет помечен подтверждённым. Это действие будет записано в аудит.'}
        actionLabel={reasonTarget?.action === 'REJECT' ? 'Отклонить' : 'Подтвердить'}
        actionVariant={reasonTarget?.action === 'REJECT' ? 'destructive' : 'default'}
        isPending={verify.isPending}
        onConfirm={(reason) => {
          if (reasonTarget) verify.mutate({ masterId: reasonTarget.masterId, body: { action: reasonTarget.action, reason } })
        }}
      />

      <SnapDialog
        // key remounts the dialog per master → fresh state seeded from props,
        // no render-phase setState.
        key={snapTarget?.masterId ?? 'none'}
        target={snapTarget}
        isPending={verify.isPending}
        onClose={() => setSnapTarget(null)}
        onConfirm={(body) => { if (snapTarget) verify.mutate({ masterId: snapTarget.masterId, body }) }}
      />
    </div>
  )
}

function SnapDialog({
  target, isPending, onClose, onConfirm,
}: {
  target: AdminMasterAddress | null
  isPending: boolean
  onClose: () => void
  onConfirm: (body: VerifyAddressBody) => void
}) {
  // Seeded from props at mount; the parent passes key={masterId} so a new target
  // remounts with fresh state (idiomatic alternative to render-phase setState).
  const [lat, setLat] = useState(target?.latitude != null ? String(target.latitude) : '')
  const [lng, setLng] = useState(target?.longitude != null ? String(target.longitude) : '')
  const [reason, setReason] = useState('')

  const latN = Number(lat)
  const lngN = Number(lng)
  const coordsValid = lat.trim() !== '' && lng.trim() !== '' &&
    Number.isFinite(latN) && latN >= -90 && latN <= 90 &&
    Number.isFinite(lngN) && lngN >= -180 && lngN <= 180
  const reasonValid = reason.trim().length >= 5
  const canSubmit = coordsValid && reasonValid && !isPending

  return (
    <Dialog open={target !== null} onOpenChange={(v) => { if (!v) onClose() }}>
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

export default function AdminMasterAddressesPage() {
  return (
    <Suspense fallback={<div className="p-4" />}>
      <AdminMasterAddressesContent />
    </Suspense>
  )
}
