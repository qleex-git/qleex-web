'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi, handleStaffError } from '@/lib/admin-api'
import { hasPermission } from '@/lib/permissions'
import { VERIFICATION_STATUS_META, PAYOUT_METHOD_LABELS, type VerificationStatus } from '@/lib/payoutMeta'
import { formatDateTime } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Card } from '@/components/ui/card'
import { ReasonDialog } from '@/components/admin/ReasonDialog'
import { toast } from 'sonner'

interface PayoutSettingsSectionProps {
  masterId: string
  actorRole: string
}

export function PayoutSettingsSection({ masterId, actorRole }: PayoutSettingsSectionProps) {
  const qc = useQueryClient()
  const [rejectOpen, setRejectOpen] = useState(false)

  const { data: settings, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'payout-settings', masterId],
    queryFn: () => adminApi.getPayoutSettings(masterId).then(r => r.data.data),
    refetchOnWindowFocus: false,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  })

  const verify = useMutation({
    mutationFn: () => adminApi.verifyPayoutSettings(masterId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'payout-settings', masterId] })
      qc.invalidateQueries({ queryKey: ['admin', 'user'] })
      toast.success('Настройки верифицированы')
    },
    onError: (err) => handleStaffError(err),
  })

  const reject = useMutation({
    mutationFn: (reason: string) => adminApi.rejectPayoutSettings(masterId, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'payout-settings', masterId] })
      qc.invalidateQueries({ queryKey: ['admin', 'user'] })
      toast.success('Настройки отклонены')
      setRejectOpen(false)
    },
    onError: (err) => handleStaffError(err),
  })

  const canVerify = hasPermission(actorRole, 'VERIFY_PAYOUT_SETTINGS')
  const canReject = hasPermission(actorRole, 'REJECT_PAYOUT_SETTINGS')

  if (isLoading) {
    return (
      <Card variant="flat" className="gap-0 p-5 space-y-3" data-testid="payout-settings-section">
        <p className="font-semibold">Настройки выплат</p>
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-5 w-full" />)}
      </Card>
    )
  }

  if (isError) {
    return (
      <Card variant="flat" className="gap-0 p-5 space-y-3" data-testid="payout-settings-section">
        <p className="font-semibold">Настройки выплат</p>
        <p className="text-sm text-state-error">Не удалось загрузить настройки выплат</p>
        <Button variant="outline" size="sm" className="rounded-xl" onClick={() => void refetch()}>
          Повторить
        </Button>
      </Card>
    )
  }

  if (!settings) {
    return (
      <Card variant="flat" className="gap-0 p-5 space-y-3" data-testid="payout-settings-section">
        <p className="font-semibold">Настройки выплат</p>
        <p className="text-sm text-text-muted">Настройки выплат не заданы</p>
      </Card>
    )
  }

  const status = settings.verificationStatus as VerificationStatus
  const statusMeta = VERIFICATION_STATUS_META[status]
  const showVerify = canVerify && (status === 'PENDING_REVIEW' || status === 'REJECTED')
  const showReject = canReject && (status === 'PENDING_REVIEW' || status === 'VERIFIED')

  return (
    <>
      <Card variant="flat" className="gap-0 divide-y" data-testid="payout-settings-section">
        <div className="px-5 py-4">
          <p className="font-semibold">Настройки выплат</p>
        </div>
        <Row label="Метод" value={PAYOUT_METHOD_LABELS[settings.method] ?? settings.method} />
        {settings.maskedCard && <Row label="Карта" value={settings.maskedCard} />}
        {settings.maskedAccount && <Row label="Счёт" value={settings.maskedAccount} />}
        {settings.maskedPhone && <Row label="Телефон" value={settings.maskedPhone} />}
        {settings.maskedInn && <Row label="ИНН" value={settings.maskedInn} />}
        {settings.bik && <Row label="БИК" value={settings.bik} />}
        <Row label="Самозанятый" value={settings.selfEmployed ? 'Да' : 'Нет'} />
        <Row
          label="Статус"
          value={
            <span className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-medium ${statusMeta?.colorClass ?? 'bg-muted text-foreground/60'}`}>
              {statusMeta?.label ?? status}
            </span>
          }
        />
        {settings.verifiedAt && <Row label="Верифицирован" value={formatDateTime(settings.verifiedAt, true)} />}
        {settings.verificationError && (
          <Row label="Причина отклонения" value={<span className="text-state-error">{settings.verificationError}</span>} />
        )}
        {(showVerify || showReject) && (
          <div className="px-5 py-4 flex gap-2">
            {showVerify && (
              <Button
                size="sm"
                className="rounded-xl"
                disabled={verify.isPending}
                onClick={() => verify.mutate()}
              >
                {verify.isPending ? 'Обработка...' : 'Верифицировать'}
              </Button>
            )}
            {showReject && (
              <Button
                variant="destructive"
                size="sm"
                className="rounded-xl"
                disabled={reject.isPending}
                onClick={() => setRejectOpen(true)}
              >
                Отклонить
              </Button>
            )}
          </div>
        )}
      </Card>
      <ReasonDialog
        open={rejectOpen}
        onOpenChange={setRejectOpen}
        title="Отклонить настройки выплат"
        description="Укажите причину отклонения. Мастер увидит эту причину."
        actionLabel="Отклонить"
        actionVariant="destructive"
        isPending={reject.isPending}
        onConfirm={(reason) => reject.mutate(reason)}
      />
    </>
  )
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 px-5 py-4">
      <span className="text-sm text-text-muted shrink-0 w-40">{label}</span>
      <div className="text-sm text-right flex-1">{value}</div>
    </div>
  )
}
