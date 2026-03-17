'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import { adminApi, handleStaffError } from '@/lib/admin-api'
import { Skeleton } from '@/components/ui/skeleton'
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
import type { PayoutDto } from '@/types/admin'

const STATUS_KEYS: PayoutStatus[] = ['PENDING', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'CANCELLED']

export default function AdminPayoutsPage() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const status = searchParams.get('status') ?? ''
  const page = Number(searchParams.get('page') ?? '0')

  const [retryTarget, setRetryTarget] = useState<string | null>(null)
  const qc = useQueryClient()
  const actor = useAuthStore((s) => s.user)
  const actorRole = actor?.role ?? ''

  const allowed = hasPermission(actorRole, 'VIEW_PAYOUTS')
  const canRetry = hasPermission(actorRole, 'RETRY_PAYOUT')
  const canViewStats = hasPermission(actorRole, 'VIEW_PAYOUT_STATS')

  function setParams(updates: Record<string, string | undefined>) {
    const params = new URLSearchParams(searchParams.toString())
    for (const [k, v] of Object.entries(updates)) {
      if (v) params.set(k, v)
      else params.delete(k)
    }
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
  }

  const { data: stats } = useQuery({
    queryKey: ['admin', 'payout-stats'],
    queryFn: () => adminApi.payoutStats().then((r) => r.data.data!),
    enabled: allowed && canViewStats,
  })

  const { data: payoutsPage, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'payouts', status, page],
    queryFn: () =>
      adminApi.listPayouts({ status: status || undefined, page, size: 20 }).then((r) => r.data.data!),
    enabled: allowed,
  })

  const retryPayout = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => adminApi.retryPayout(id, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'payouts'] })
      qc.invalidateQueries({ queryKey: ['admin', 'payout-stats'] })
      toast.success('Выплата повторена')
      setRetryTarget(null)
    },
    onError: (err) => handleStaffError(err),
  })

  if (!allowed) return <AccessDenied />
  if (isError && !payoutsPage) return <QueryErrorCard onRetry={() => void refetch()} />

  const payouts = payoutsPage?.content ?? []

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Выплаты</h1>

      {/* Stats */}
      {canViewStats && stats && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: 'Успешные', value: stats.succeededCount, color: 'text-green-600' },
              { label: 'Ошибки', value: stats.failedCount, color: 'text-red-600' },
              { label: 'В обработке', value: stats.processingCount, color: 'text-blue-600' },
              { label: 'Ожидают', value: stats.pendingCount, color: 'text-yellow-600' },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border bg-card p-4">
                <p className="text-sm text-muted-foreground">{s.label}</p>
                <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
              </div>
            ))}
          </div>
          <div className="flex gap-4 text-sm text-muted-foreground px-1">
            <span>Всего выплачено: <strong className="text-foreground">{formatKopecks(Number(stats.totalPaidKopecks))}</strong></span>
            <span>Success rate: <strong className="text-foreground">{(stats.successRate * 100).toFixed(1)}%</strong></span>
          </div>
        </div>
      )}

      {/* Status filter */}
      <div className="flex gap-1 flex-wrap">
        <Button
          variant={!status ? 'default' : 'outline'}
          size="sm"
          className="rounded-xl h-9"
          onClick={() => setParams({ status: undefined, page: undefined })}
        >
          Все
        </Button>
        {STATUS_KEYS.map((s) => (
          <Button
            key={s}
            variant={status === s ? 'default' : 'outline'}
            size="sm"
            className="rounded-xl h-9"
            onClick={() => setParams({ status: s, page: undefined })}
          >
            {PAYOUT_STATUS_META[s].label}
          </Button>
        ))}
      </div>

      {/* Table */}
      <div className="rounded-2xl border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                {[
                  'ID', 'Payment ID', 'Брутто', 'Комиссия', 'Нетто',
                  'Статус', 'Тип', 'Попытка', 'Дата',
                  ...(canRetry ? ['Действия'] : []),
                ].map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-medium text-muted-foreground whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {isLoading && Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>
                  {Array.from({ length: canRetry ? 10 : 9 }).map((_, j) => (
                    <td key={j} className="px-4 py-3"><Skeleton className="h-4 w-20" /></td>
                  ))}
                </tr>
              ))}
              {payouts.map((p: PayoutDto) => {
                const meta = PAYOUT_STATUS_META[p.status as PayoutStatus]
                return (
                  <tr
                    key={p.id}
                    className="hover:bg-muted/30 transition-colors cursor-pointer"
                    onClick={() => router.push(`/admin/payouts/${p.id}`)}
                  >
                    <td className="px-4 py-3"><CopyIdButton id={p.id} /></td>
                    <td className="px-4 py-3"><CopyIdButton id={p.paymentId} /></td>
                    <td className="px-4 py-3">{formatKopecks(p.grossAmountKopecks)}</td>
                    <td className="px-4 py-3">{formatKopecks(p.platformFeeKopecks)}</td>
                    <td className="px-4 py-3">{formatKopecks(p.netAmountKopecks)}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-medium ${meta?.colorClass ?? 'bg-gray-100 text-gray-700'}`}>
                        {meta?.label ?? p.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">{PAYOUT_FLOW_LABELS[p.flowType] ?? p.flowType}</td>
                    <td className="px-4 py-3">{p.attemptNo}</td>
                    <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{formatDateTime(p.createdAt)}</td>
                    {canRetry && (
                      <td className="px-4 py-3">
                        {p.status === 'FAILED' && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="rounded-lg h-7 text-xs"
                            disabled={retryPayout.isPending}
                            onClick={(e) => { e.stopPropagation(); setRetryTarget(p.id) }}
                          >
                            Повторить
                          </Button>
                        )}
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {!isLoading && payouts.length === 0 && (
          <div className="py-12 text-center text-muted-foreground">Выплаты не найдены</div>
        )}
      </div>

      {/* Pagination */}
      {payoutsPage && payoutsPage.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl"
            disabled={page === 0}
            onClick={() => setParams({ page: String(page - 1) })}
          >
            Назад
          </Button>
          <span className="text-sm text-muted-foreground">
            {page + 1} / {payoutsPage.totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl"
            disabled={page + 1 >= payoutsPage.totalPages}
            onClick={() => setParams({ page: String(page + 1) })}
          >
            Далее
          </Button>
        </div>
      )}

      <ReasonDialog
        open={retryTarget !== null}
        onOpenChange={(v) => { if (!v) setRetryTarget(null) }}
        title="Повторить выплату?"
        description="Повторная выплата может привести к дублированию, если предыдущая уже обработана провайдером. Укажите причину."
        actionLabel="Повторить"
        isPending={retryPayout.isPending}
        onConfirm={(reason) => {
          if (retryTarget) retryPayout.mutate({ id: retryTarget, reason })
        }}
      />
    </div>
  )
}
