'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import { supportApi } from '@/lib/admin-api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FormError } from '@/components/ui/form-error'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { AccessDenied } from '@/components/admin/AccessDenied'
import { CopyIdButton } from '@/components/admin/CopyIdButton'
import { DataSurface } from '@/components/shared/DataSurface'
import { EmptyState } from '@/components/shared/EmptyState'
import { MobileDataCard } from '@/components/shared/MobileDataCard'
import { FilterDrawer } from '@/components/shared/FilterDrawer'
import { PageHeader } from '@/components/layout/PageHeader'
import { useAuthStore } from '@/stores/auth'
import { hasPermission } from '@/lib/permissions'
import { formatKopecks, formatDateTime, isValidUUID } from '@/lib/format'
import { PAYOUT_STATUS_META, PAYOUT_FLOW_LABELS, type PayoutStatus } from '@/lib/payoutMeta'
import { Banknote, Calendar } from 'lucide-react'
import type { PayoutDto } from '@/types/admin'

export default function SupportPayoutsPage() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const page = Number(searchParams.get('page') ?? '0')
  const masterIdParam = searchParams.get('masterId') ?? ''
  const bookingIdParam = searchParams.get('bookingId') ?? ''

  const [masterIdInput, setMasterIdInput] = useState(masterIdParam)
  const [bookingIdInput, setBookingIdInput] = useState(bookingIdParam)

  const actor = useAuthStore((s) => s.user)
  const actorRole = actor?.role ?? ''
  const allowed = hasPermission(actorRole, 'VIEW_PAYOUTS')

  const masterIdError = masterIdInput.trim() && !isValidUUID(masterIdInput.trim())
  const bookingIdError = bookingIdInput.trim() && !isValidUUID(bookingIdInput.trim())

  function setParams(updates: Record<string, string | undefined>) {
    const params = new URLSearchParams(searchParams.toString())
    for (const [k, v] of Object.entries(updates)) {
      if (v) params.set(k, v); else params.delete(k)
    }
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
  }

  function applyFilters() {
    if (masterIdError || bookingIdError) return
    setParams({ masterId: masterIdInput.trim() || undefined, bookingId: bookingIdInput.trim() || undefined, page: undefined })
  }

  const { data: payoutsPage, isLoading, isError, refetch } = useQuery({
    queryKey: ['support', 'payouts', masterIdParam, bookingIdParam, page],
    queryFn: () => supportApi.listPayouts({
      masterId: masterIdParam.trim() || undefined,
      bookingId: bookingIdParam.trim() || undefined,
      page, size: 20,
    }).then((r) => r.data.data!),
    enabled: allowed && (!masterIdParam || isValidUUID(masterIdParam)) && (!bookingIdParam || isValidUUID(bookingIdParam)),
  })

  if (!allowed) return <AccessDenied />
  if (isError && !payoutsPage) return <QueryErrorCard onRetry={() => void refetch()} />

  const payouts = payoutsPage?.content ?? []
  const activeFilterCount = [masterIdParam, bookingIdParam].filter(Boolean).length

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
      <PageHeader title="Выплаты" />

      <DataSurface
        items={payouts}
        isLoading={isLoading}
        emptyState={<EmptyState size="inline" title="Выплаты не найдены" />}
        toolbar={
          <FilterDrawer activeCount={activeFilterCount} mode="draft" onApply={applyFilters}
            onReset={() => { setMasterIdInput(''); setBookingIdInput(''); setParams({ masterId: undefined, bookingId: undefined, page: undefined }) }}>
            <div className="flex-1 space-y-1">
              <Input value={masterIdInput} onChange={(e) => setMasterIdInput(e.target.value)}
                placeholder="Master ID (UUID)" className="rounded-xl h-9"
                error={masterIdError} errorId="support-payouts-master-id-error"
                onKeyDown={(e) => e.key === 'Enter' && applyFilters()} />
              {/* announce={false}: re-validated on every keystroke — an assertive
                  live region here would interrupt on every character typed. */}
              <FormError id="support-payouts-master-id-error" announce={false} className="text-xs">
                {masterIdError ? 'Некорректный UUID' : null}
              </FormError>
            </div>
            <div className="flex-1 space-y-1">
              <Input value={bookingIdInput} onChange={(e) => setBookingIdInput(e.target.value)}
                placeholder="Booking ID (UUID)" className="rounded-xl h-9"
                error={bookingIdError} errorId="support-payouts-booking-id-error"
                onKeyDown={(e) => e.key === 'Enter' && applyFilters()} />
              <FormError id="support-payouts-booking-id-error" announce={false} className="text-xs">
                {bookingIdError ? 'Некорректный UUID' : null}
              </FormError>
            </div>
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
            />
          )
        }}
        renderTable={() => (
          <div className="rounded-2xl border overflow-hidden overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-tinted">
                <tr>
                  {['ID', 'Payment ID', 'Брутто', 'Комиссия', 'Нетто', 'Статус', 'Тип', 'Попытка', 'Дата'].map((h) => (
                    <th key={h} className="px-3 py-2 text-left font-medium text-xs text-text-muted whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {payouts.map((p: PayoutDto) => {
                  const meta = PAYOUT_STATUS_META[p.status as PayoutStatus]
                  return (
                    <tr key={p.id} className="hover:bg-surface-tinted/50 transition-colors">
                      <td className="px-3 py-2"><CopyIdButton id={p.id} /></td>
                      <td className="px-3 py-2"><CopyIdButton id={p.paymentId} /></td>
                      <td className="px-3 py-2">{formatKopecks(p.grossAmountKopecks)}</td>
                      <td className="px-3 py-2">{formatKopecks(p.platformFeeKopecks)}</td>
                      <td className="px-3 py-2">{formatKopecks(p.netAmountKopecks)}</td>
                      <td className="px-3 py-2">
                        <span className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-medium ${meta?.colorClass ?? 'bg-surface-tinted text-text-secondary'}`}>
                          {meta?.label ?? p.status}
                        </span>
                      </td>
                      <td className="px-3 py-2">{PAYOUT_FLOW_LABELS[p.flowType] ?? p.flowType}</td>
                      <td className="px-3 py-2">{p.attemptNo}</td>
                      <td className="px-3 py-2 text-text-muted whitespace-nowrap">{formatDateTime(p.createdAt)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      />
    </div>
  )
}
