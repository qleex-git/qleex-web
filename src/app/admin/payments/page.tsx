'use client'

import { useState } from 'react'
import { useFilterParams, numberCodec } from '@/hooks/useFilterParams'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi, handleStaffError } from '@/lib/admin-api'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { ReasonDialog } from '@/components/admin/ReasonDialog'
import { AccessDenied } from '@/components/admin/AccessDenied'
import { CopyIdButton } from '@/components/admin/CopyIdButton'
import { DataSurface } from '@/components/shared/DataSurface'
import { EmptyState } from '@/components/shared/EmptyState'
import { MobileDataCard } from '@/components/shared/MobileDataCard'
import { FilterDrawer } from '@/components/shared/FilterDrawer'
import { PageHeader } from '@/components/layout/PageHeader'
import { useAuthStore } from '@/stores/auth'
import { hasPermission } from '@/lib/permissions'
import { formatKopecks, formatAgeHours, formatDateTime } from '@/lib/format'
import { STUCK_HOURS_OPTIONS, isTerminalProviderStatus } from '@/lib/payoutMeta'
import { toast } from 'sonner'
import { Clock, CreditCard, Info } from 'lucide-react'
import type { StuckPayment } from '@/types/admin'

type ActionType = 'capture' | 'cancel'

export default function AdminPaymentsPage() {
  const { filters: { hours }, setFilter: setPaymentFilter } = useFilterParams({
    codecs: { hours: numberCodec(6) },
  })
  const setHours = (h: number) => setPaymentFilter('hours', h)
  const [actionTarget, setActionTarget] = useState<{ id: string; type: ActionType } | null>(null)
  const [providerSheetId, setProviderSheetId] = useState<string | null>(null)
  const qc = useQueryClient()
  const actor = useAuthStore((s) => s.user)
  const actorRole = actor?.role ?? ''

  const allowed = hasPermission(actorRole, 'VIEW_PAYMENTS')
  const canCapture = hasPermission(actorRole, 'FORCE_CAPTURE')
  const canCancel = hasPermission(actorRole, 'FORCE_CANCEL')
  const showActions = canCapture || canCancel

  const { data: payments, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'stuck-payments', hours],
    queryFn: () => adminApi.listStuckPayments(hours).then((r) => r.data.data ?? []),
    enabled: allowed,
  })

  const forceAction = useMutation({
    mutationFn: ({ id, type, reason }: { id: string; type: ActionType; reason: string }) =>
      type === 'capture' ? adminApi.forceCapture(id, reason) : adminApi.forceCancel(id, reason),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['admin', 'stuck-payments'] })
      toast.success(variables.type === 'capture' ? 'Платёж захвачен' : 'Платёж отменён')
      setActionTarget(null)
    },
    onError: (err) => handleStaffError(err),
  })

  const { data: providerState, isLoading: providerLoading, isError: providerError } = useQuery({
    queryKey: ['admin', 'provider-state', providerSheetId],
    queryFn: () => adminApi.getProviderState(providerSheetId!).then((r) => r.data.data ?? {}),
    enabled: !!providerSheetId,
  })

  if (!allowed) return <AccessDenied />
  if (isError && !payments) return <QueryErrorCard onRetry={() => void refetch()} />

  function buildActions(p: StuckPayment) {
    const actions: { label: string; onClick: () => void; variant?: 'destructive'; icon?: typeof Info }[] = [
      { label: 'Детали', onClick: () => setProviderSheetId(p.paymentId), icon: Info },
    ]
    if (canCapture && !isTerminalProviderStatus(p.providerRawStatus ?? undefined)) {
      actions.push({ label: 'Захватить', onClick: () => setActionTarget({ id: p.paymentId, type: 'capture' }) })
    }
    if (canCancel && !isTerminalProviderStatus(p.providerRawStatus ?? undefined)) {
      actions.push({ label: 'Отменить', onClick: () => setActionTarget({ id: p.paymentId, type: 'cancel' }), variant: 'destructive' })
    }
    return actions
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Застрявшие платежи" />

      <DataSurface
        items={payments ?? []}
        isLoading={isLoading}
        emptyState={<EmptyState size="inline" title="Застрявших платежей нет" />}
        toolbar={
          <FilterDrawer activeCount={hours !== 6 ? 1 : 0}>
            <div className="flex gap-1">
              {STUCK_HOURS_OPTIONS.map((h) => (
                <Button key={h} variant={hours === h ? 'default' : 'outline'} size="sm"
                  className="rounded-xl h-9" onClick={() => setHours(h)}>
                  {h}ч
                </Button>
              ))}
            </div>
          </FilterDrawer>
        }
        density="compact"
        ariaLabel="Застрявшие платежи"
        renderCard={(p: StuckPayment) => (
          <MobileDataCard
            key={p.paymentId}
            title={formatKopecks(p.amountKopecks)}
            subtitle={`${p.provider} · ${p.providerRawStatus ?? '—'}`}
            status={{ label: formatAgeHours(p.ageHours), variant: 'outline' }}
            metadata={[
              { icon: CreditCard, label: p.paymentId.slice(0, 8) + '…' },
              ...(p.holdExpiresAt ? [{ icon: Clock, label: `Холд до ${formatDateTime(p.holdExpiresAt)}` }] : []),
            ]}
            actions={showActions ? buildActions(p) : undefined}
          />
        )}
        renderTable={() => (
          <div className="rounded-2xl border overflow-hidden overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-tinted">
                <tr>
                  {['Payment ID', 'Booking ID', 'Провайдер', 'Сумма', 'Возраст', 'Статус провайдера', 'Холд до',
                    ...(showActions ? ['Действия'] : [])].map((h) => (
                    <th key={h} className="px-3 py-2 text-left font-medium text-xs text-text-muted whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {(payments ?? []).map((p: StuckPayment) => (
                  <tr key={p.paymentId} className="hover:bg-surface-tinted/50 transition-colors">
                    <td className="px-3 py-2"><CopyIdButton id={p.paymentId} /></td>
                    <td className="px-3 py-2"><CopyIdButton id={p.bookingId} /></td>
                    <td className="px-3 py-2">{p.provider}</td>
                    <td className="px-3 py-2">{formatKopecks(p.amountKopecks)}</td>
                    <td className="px-3 py-2">{formatAgeHours(p.ageHours)}</td>
                    <td className="px-3 py-2">
                      {p.providerRawStatus ? <span className="inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-mono bg-surface-tinted">{p.providerRawStatus}</span> : '—'}
                    </td>
                    <td className="px-3 py-2 text-text-muted whitespace-nowrap">{p.holdExpiresAt ? formatDateTime(p.holdExpiresAt) : '—'}</td>
                    {showActions && (
                      <td className="px-3 py-2">
                        <div className="flex gap-1">
                          <Button variant="outline" size="sm" className="rounded-lg h-9 text-xs" onClick={() => setProviderSheetId(p.paymentId)}>Детали</Button>
                          {canCapture && !isTerminalProviderStatus(p.providerRawStatus ?? undefined) && (
                            <Button variant="outline" size="sm" className="rounded-lg h-9 text-xs text-state-success border-state-success/30"
                              onClick={() => setActionTarget({ id: p.paymentId, type: 'capture' })} disabled={forceAction.isPending}>Захватить</Button>
                          )}
                          {canCancel && !isTerminalProviderStatus(p.providerRawStatus ?? undefined) && (
                            <Button variant="outline" size="sm" className="rounded-lg h-9 text-xs text-state-error border-state-error/30"
                              onClick={() => setActionTarget({ id: p.paymentId, type: 'cancel' })} disabled={forceAction.isPending}>Отменить</Button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      />

      <Dialog
        open={!!providerSheetId}
        onOpenChange={(open) => { if (!open) setProviderSheetId(null) }}
      >
        <DialogContent className="max-w-2xl max-h-[85svh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Статус провайдера</DialogTitle>
            <DialogDescription>
              Сырое состояние платежа у платёжного провайдера для диагностики.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {providerLoading && <div className="py-8 text-center text-text-muted">Загрузка...</div>}
            {providerError && <div className="py-8 text-center text-state-error">Ошибка загрузки</div>}
            {providerState && !providerLoading && (
              <pre className="overflow-auto whitespace-pre-wrap break-all font-mono text-xs max-h-96 bg-surface-tinted rounded-xl p-4">
                {JSON.stringify(providerState, null, 2)}
              </pre>
            )}
            <div className="flex justify-end gap-2">
              {providerState && !providerLoading && (
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-xl"
                  onClick={() => { navigator.clipboard.writeText(JSON.stringify(providerState, null, 2)); toast.success('Скопировано') }}
                >
                  Скопировать
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={() => setProviderSheetId(null)}>
                Закрыть
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ReasonDialog
        open={actionTarget !== null}
        onOpenChange={(v) => { if (!v) setActionTarget(null) }}
        title={actionTarget?.type === 'capture' ? 'Захватить платёж вручную?' : 'Отменить платёж вручную?'}
        description="Это ручное действие будет записано в аудит. Укажите причину."
        actionLabel={actionTarget?.type === 'capture' ? 'Захватить' : 'Отменить'}
        actionVariant={actionTarget?.type === 'cancel' ? 'destructive' : 'default'}
        isPending={forceAction.isPending}
        onConfirm={(reason) => {
          if (actionTarget) forceAction.mutate({ id: actionTarget.id, type: actionTarget.type, reason })
        }}
      />
    </div>
  )
}
