'use client'

import { Suspense, useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import { adminApi, handleStaffError } from '@/lib/admin-api'
import { Button } from '@/components/ui/button'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { ReasonDialog } from '@/components/admin/ReasonDialog'
import { AccessDenied } from '@/components/admin/AccessDenied'
import { CopyIdButton } from '@/components/admin/CopyIdButton'
import { DateRangePicker } from '@/components/admin/analytics/DateRangePicker'
import { DataSurface } from '@/components/shared/DataSurface'
import { EmptyState } from '@/components/shared/EmptyState'
import { MobileDataCard } from '@/components/shared/MobileDataCard'
import { FilterDrawer } from '@/components/shared/FilterDrawer'
import { PageHeader } from '@/components/layout/PageHeader'
import { useDateRange } from '@/hooks/admin/useDateRange'
import { useAuthStore } from '@/stores/auth'
import { hasPermission } from '@/lib/permissions'
import { formatKopecks, formatDateTime } from '@/lib/format'
import { PAYOUT_STATUS_META, PAYOUT_FLOW_LABELS, type PayoutStatus } from '@/lib/payoutMeta'
import { toast } from 'sonner'
import { Download, RefreshCw, Banknote, Calendar } from 'lucide-react'
import type { PayoutDto } from '@/types/admin'

const STATUS_KEYS: PayoutStatus[] = ['PENDING', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'CANCELLED']

function sanitizeCell(val: string): string {
  if (/^[=+\-@]/.test(val)) return '\t' + val
  return val
}

function serializePayoutToCsvRow(p: PayoutDto): string[] {
  return [
    p.id, p.paymentId,
    (p.grossAmountKopecks / 100).toFixed(2),
    (p.platformFeeKopecks / 100).toFixed(2),
    (p.netAmountKopecks / 100).toFixed(2),
    PAYOUT_STATUS_META[p.status as PayoutStatus]?.label ?? p.status,
    PAYOUT_FLOW_LABELS[p.flowType] ?? p.flowType,
    String(p.attemptNo),
    formatDateTime(p.createdAt, true),
  ].map(sanitizeCell)
}

function escapeCsvField(field: string): string {
  if (field.includes('"') || field.includes(',') || field.includes('\n')) return '"' + field.replace(/"/g, '""') + '"'
  return field
}

function downloadPayoutsCSV(payouts: PayoutDto[], from: string, to: string) {
  const BOM = '\uFEFF'
  const headers = ['ID', 'Payment ID', 'Брутто ₽', 'Комиссия ₽', 'Нетто ₽', 'Статус', 'Тип', 'Попытка', 'Дата']
  const rows = payouts.map(p => serializePayoutToCsvRow(p).map(escapeCsvField).join(','))
  const csv = BOM + headers.map(escapeCsvField).join(',') + '\n' + rows.join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `payouts-${from}_to_${to}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

function AdminPayoutsContent() {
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

  const range = useDateRange('30d')

  function setParams(updates: Record<string, string | undefined>) {
    const params = new URLSearchParams(searchParams.toString())
    for (const [k, v] of Object.entries(updates)) {
      if (v) params.set(k, v); else params.delete(k)
    }
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
  }

  useEffect(() => {
    if (page !== 0) setParams({ page: undefined })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range.from, range.to])

  const { data: stats } = useQuery({
    queryKey: ['admin', 'payout-stats'],
    queryFn: () => adminApi.payoutStats().then((r) => r.data.data!),
    enabled: allowed && canViewStats,
  })

  const { data: payoutsPage, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'payouts', status, page, range.from, range.to],
    queryFn: () => adminApi.listPayouts({ status: status || undefined, page, size: 20, from: range.from, to: range.to }).then((r) => r.data.data!),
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
  const activeFilterCount = (status ? 1 : 0)

  const pagination = payoutsPage && (payoutsPage.totalPages ?? 0) > 1 ? (
    <div className="flex items-center gap-3">
      <Button variant="outline" size="sm" className="rounded-xl" disabled={page === 0}
        onClick={() => setParams({ page: String(page - 1) })}>Назад</Button>
      <span className="text-sm text-text-muted">{page + 1} / {payoutsPage.totalPages ?? 0}</span>
      <Button variant="outline" size="sm" className="rounded-xl" disabled={page + 1 >= (payoutsPage.totalPages ?? 0)}
        onClick={() => setParams({ page: String(page + 1) })}>Далее</Button>
    </div>
  ) : undefined

  return (
    <div className="space-y-4">
      <PageHeader
        title="Выплаты"
        actions={payouts.length > 0 ? (
          <Button variant="outline" size="sm" className="rounded-xl gap-1.5" data-testid="csv-download"
            onClick={() => downloadPayoutsCSV(payouts, range.from, range.to)}>
            <Download size={14} /> Скачать CSV (стр. {page + 1})
          </Button>
        ) : undefined}
      />

      <DateRangePicker {...range} />

      {canViewStats && stats && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: 'Успешные', value: stats.succeededCount, color: 'text-state-success' },
              { label: 'Ошибки', value: stats.failedCount, color: 'text-state-error' },
              { label: 'В обработке', value: stats.processingCount, color: 'text-state-info' },
              { label: 'Ожидают', value: stats.pendingCount, color: 'text-state-warning' },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border bg-card p-4">
                <p className="text-sm text-text-muted">{s.label}</p>
                <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
              </div>
            ))}
          </div>
          <div className="flex gap-4 text-sm text-text-muted px-1">
            <span>Всего выплачено: <strong className="text-foreground">{formatKopecks(Number(stats.totalPaidKopecks))}</strong></span>
            <span>Success rate: <strong className="text-foreground">{(stats.successRate * 100).toFixed(1)}%</strong></span>
          </div>
        </div>
      )}

      <DataSurface
        items={payouts}
        isLoading={isLoading}
        emptyState={<EmptyState size="inline" title="Выплаты не найдены" />}
        toolbar={
          <FilterDrawer activeCount={activeFilterCount}>
            <Button variant={!status ? 'default' : 'outline'} size="sm" className="rounded-xl h-9"
              onClick={() => setParams({ status: undefined, page: undefined })}>Все</Button>
            {STATUS_KEYS.map((s) => (
              <Button key={s} variant={status === s ? 'default' : 'outline'} size="sm" className="rounded-xl h-9"
                onClick={() => setParams({ status: s, page: undefined })}>
                {PAYOUT_STATUS_META[s].label}
              </Button>
            ))}
          </FilterDrawer>
        }
        density="compact"
        ariaLabel="Выплаты"
        pagination={pagination}
        renderCard={(p: PayoutDto) => {
          const meta = PAYOUT_STATUS_META[p.status as PayoutStatus]
          return (
            <MobileDataCard
              key={p.id}
              title={formatKopecks(p.netAmountKopecks)}
              subtitle={`${PAYOUT_FLOW_LABELS[p.flowType] ?? p.flowType} · Попытка ${p.attemptNo}`}
              status={{ label: meta?.label ?? p.status, variant: p.status === 'SUCCEEDED' ? 'default' : p.status === 'FAILED' ? 'destructive' : 'outline' }}
              metadata={[
                { icon: Banknote, label: `Брутто ${formatKopecks(p.grossAmountKopecks)}` },
                { icon: Calendar, label: formatDateTime(p.createdAt) },
              ]}
              onClick={() => router.push(`/admin/payouts/${p.id}`)}
              actions={canRetry && p.status === 'FAILED' ? [{
                label: 'Повторить',
                onClick: () => setRetryTarget(p.id),
                icon: RefreshCw,
              }] : undefined}
            />
          )
        }}
        renderTable={() => (
          <div className="rounded-2xl border overflow-hidden overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-tinted">
                <tr>
                  {['ID', 'Payment ID', 'Брутто', 'Комиссия', 'Нетто', 'Статус', 'Тип', 'Попытка', 'Дата',
                    ...(canRetry ? ['Действия'] : [])].map((h) => (
                    <th key={h} className="px-3 py-2 text-left font-medium text-xs text-text-muted whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {payouts.map((p: PayoutDto) => {
                  const meta = PAYOUT_STATUS_META[p.status as PayoutStatus]
                  return (
                    <tr key={p.id} className="hover:bg-surface-tinted/50 transition-colors cursor-pointer"
                      onClick={() => router.push(`/admin/payouts/${p.id}`)}>
                      <td className="px-3 py-2"><CopyIdButton id={p.id} /></td>
                      <td className="px-3 py-2"><CopyIdButton id={p.paymentId} /></td>
                      <td className="px-3 py-2">{formatKopecks(p.grossAmountKopecks)}</td>
                      <td className="px-3 py-2">{formatKopecks(p.platformFeeKopecks)}</td>
                      <td className="px-3 py-2">{formatKopecks(p.netAmountKopecks)}</td>
                      <td className="px-3 py-2">
                        <span className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-medium ${meta?.colorClass ?? 'bg-muted text-foreground/60'}`}>
                          {meta?.label ?? p.status}
                        </span>
                      </td>
                      <td className="px-3 py-2">{PAYOUT_FLOW_LABELS[p.flowType] ?? p.flowType}</td>
                      <td className="px-3 py-2">{p.attemptNo}</td>
                      <td className="px-3 py-2 text-text-muted whitespace-nowrap">{formatDateTime(p.createdAt)}</td>
                      {canRetry && (
                        <td className="px-3 py-2">
                          {p.status === 'FAILED' && (
                            <Button variant="outline" size="sm" className="rounded-lg h-9 text-xs"
                              disabled={retryPayout.isPending}
                              onClick={(e) => { e.stopPropagation(); setRetryTarget(p.id) }}>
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
        )}
      />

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

export default function AdminPayoutsPage() {
  return (
    <Suspense fallback={<div className="p-4" />}>
      <AdminPayoutsContent />
    </Suspense>
  )
}
