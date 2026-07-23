'use client'

import { useState } from 'react'
import { useParams } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi, handleStaffError } from '@/lib/admin-api'
import { Skeleton } from '@/components/ui/skeleton'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { ReasonDialog } from '@/components/admin/ReasonDialog'
import { AccessDenied } from '@/components/admin/AccessDenied'
import { CopyIdButton } from '@/components/admin/CopyIdButton'
import { useAuthStore } from '@/stores/auth'
import { hasPermission } from '@/lib/permissions'
import { formatKopecks, formatDateTime } from '@/lib/format'
import { PAYOUT_STATUS_META, PAYOUT_FLOW_LABELS, type PayoutStatus } from '@/lib/payoutMeta'
import { toast } from 'sonner'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-4 py-2">
      <span className="w-40 shrink-0 text-sm text-text-muted">{label}</span>
      <span className="flex-1 text-sm">{children}</span>
    </div>
  )
}

export default function AdminPayoutDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [retryOpen, setRetryOpen] = useState(false)
  const qc = useQueryClient()
  const actor = useAuthStore((s) => s.user)
  const actorRole = actor?.role ?? ''
  const allowed = hasPermission(actorRole, 'VIEW_PAYOUTS')

  const { data: payout, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'payout', id],
    queryFn: () => adminApi.getPayout(id).then((r) => r.data.data!),
    enabled: allowed,
  })

  const retryPayout = useMutation({
    mutationFn: ({ reason }: { reason: string }) => adminApi.retryPayout(id, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'payout', id] })
      qc.invalidateQueries({ queryKey: ['admin', 'payouts'] })
      toast.success('Выплата повторена')
      setRetryOpen(false)
    },
    onError: (err) => handleStaffError(err),
  })

  if (!allowed) return <AccessDenied />
  if (isError) return <QueryErrorCard onRetry={() => void refetch()} />

  if (isLoading || !payout) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-6 w-32" />
        <Card variant="flat" padding="lg" className="space-y-3">
          {Array.from({ length: 10 }).map((_, i) => (
            <Skeleton key={i} className="h-5 w-full" />
          ))}
        </Card>
      </div>
    )
  }

  const meta = PAYOUT_STATUS_META[payout.status as PayoutStatus]
  const canRetry = payout.status === 'FAILED' && hasPermission(actorRole, 'RETRY_PAYOUT')

  return (
    <div className="space-y-4">
      <Link
        href="/admin/payouts"
        className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-foreground transition-colors"
      >
        <ArrowLeft size={14} />
        Назад к выплатам
      </Link>

      <h1 className="text-2xl font-bold">Выплата</h1>

      <Card variant="flat" padding="lg" className="divide-y">
        <Row label="ID"><CopyIdButton id={payout.id} /></Row>
        <Row label="Payment ID"><CopyIdButton id={payout.paymentId} /></Row>
        <Row label="Статус">
          <span className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-medium ${meta?.colorClass ?? 'bg-muted text-foreground/60'}`}>
            {meta?.label ?? payout.status}
          </span>
        </Row>
        <Row label="Тип">{PAYOUT_FLOW_LABELS[payout.flowType] ?? payout.flowType}</Row>
        <Row label="Сумма брутто">{formatKopecks(payout.grossAmountKopecks)}</Row>
        <Row label="Комиссия">{formatKopecks(payout.platformFeeKopecks)}</Row>
        <Row label="Сумма нетто">{formatKopecks(payout.netAmountKopecks)}</Row>
        <Row label="Доступна с">{formatDateTime(payout.availableAt, true)}</Row>
        <Row label="Запланирована">{payout.scheduledAt ? formatDateTime(payout.scheduledAt, true) : '—'}</Row>
        <Row label="Обработана">{payout.processedAt ? formatDateTime(payout.processedAt, true) : '—'}</Row>
        <Row label="Попытка">{payout.attemptNo}</Row>
        {payout.errorMessage && (
          <Row label="Ошибка">
            <span className="text-state-error">{payout.errorMessage}</span>
          </Row>
        )}
        <Row label="Создана">{formatDateTime(payout.createdAt, true)}</Row>
      </Card>

      {canRetry && (
        <div>
          <Button
            className="rounded-xl"
            onClick={() => setRetryOpen(true)}
            disabled={retryPayout.isPending}
          >
            Повторить выплату
          </Button>
        </div>
      )}

      <ReasonDialog
        open={retryOpen}
        onOpenChange={setRetryOpen}
        title="Повторить выплату?"
        description="Повторная выплата может привести к дублированию, если предыдущая уже обработана провайдером. Укажите причину."
        actionLabel="Повторить"
        isPending={retryPayout.isPending}
        onConfirm={(reason) => retryPayout.mutate({ reason })}
      />
    </div>
  )
}
