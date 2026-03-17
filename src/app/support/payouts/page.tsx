'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import { supportApi } from '@/lib/admin-api'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { AccessDenied } from '@/components/admin/AccessDenied'
import { CopyIdButton } from '@/components/admin/CopyIdButton'
import { useAuthStore } from '@/stores/auth'
import { hasPermission } from '@/lib/permissions'
import { formatKopecks, formatDateTime, isValidUUID } from '@/lib/format'
import { PAYOUT_STATUS_META, PAYOUT_FLOW_LABELS, type PayoutStatus } from '@/lib/payoutMeta'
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
      if (v) params.set(k, v)
      else params.delete(k)
    }
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
  }

  function applyFilters() {
    if (masterIdError || bookingIdError) return
    setParams({
      masterId: masterIdInput.trim() || undefined,
      bookingId: bookingIdInput.trim() || undefined,
      page: undefined,
    })
  }

  const queryMasterId = masterIdParam.trim()
  const queryBookingId = bookingIdParam.trim()

  const { data: payoutsPage, isLoading, isError, refetch } = useQuery({
    queryKey: ['support', 'payouts', queryMasterId, queryBookingId, page],
    queryFn: () =>
      supportApi.listPayouts({
        masterId: queryMasterId || undefined,
        bookingId: queryBookingId || undefined,
        page,
        size: 20,
      }).then((r) => r.data.data!),
    enabled: allowed && (!queryMasterId || isValidUUID(queryMasterId)) && (!queryBookingId || isValidUUID(queryBookingId)),
  })

  if (!allowed) return <AccessDenied />
  if (isError && !payoutsPage) return <QueryErrorCard onRetry={() => void refetch()} />

  const payouts = payoutsPage?.content ?? []

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Выплаты</h1>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex-1 space-y-1">
          <Input
            value={masterIdInput}
            onChange={(e) => setMasterIdInput(e.target.value)}
            placeholder="Master ID (UUID)"
            className="rounded-xl h-9"
            onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
          />
          {masterIdError && <p className="text-xs text-destructive">Некорректный UUID</p>}
        </div>
        <div className="flex-1 space-y-1">
          <Input
            value={bookingIdInput}
            onChange={(e) => setBookingIdInput(e.target.value)}
            placeholder="Booking ID (UUID)"
            className="rounded-xl h-9"
            onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
          />
          {bookingIdError && <p className="text-xs text-destructive">Некорректный UUID</p>}
        </div>
        <Button
          variant="outline"
          size="sm"
          className="rounded-xl h-9 self-start"
          onClick={applyFilters}
          disabled={!!masterIdError || !!bookingIdError}
        >
          Применить
        </Button>
      </div>

      {/* Table */}
      <div className="rounded-2xl border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                {['ID', 'Payment ID', 'Брутто', 'Комиссия', 'Нетто', 'Статус', 'Тип', 'Попытка', 'Дата'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-medium text-muted-foreground whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {isLoading && Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>
                  {Array.from({ length: 9 }).map((_, j) => (
                    <td key={j} className="px-4 py-3"><Skeleton className="h-4 w-20" /></td>
                  ))}
                </tr>
              ))}
              {payouts.map((p: PayoutDto) => {
                const meta = PAYOUT_STATUS_META[p.status as PayoutStatus]
                return (
                  <tr key={p.id} className="hover:bg-muted/30 transition-colors">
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
    </div>
  )
}
