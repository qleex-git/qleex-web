'use client'

import { Suspense, useState } from 'react'
import { useBookings, useConfirmBooking, useCompleteBooking, useNoShow, useArriveBooking } from '@/hooks/useBookings'
import { BOOKING_STATUS_META } from '@/features/bookings/statusMeta'
import { PageHeader } from '@/components/layout/PageHeader'
import { BookingDetailSheet } from '@/components/shared/BookingDetailSheet'
import { PullToRefreshWrapper } from '@/components/shared/PullToRefreshWrapper'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { Booking } from '@/types/api'
import { useOpenBookingFromQuery } from '@/hooks/useOpenBookingFromQuery'
import { EmptyState } from '@/components/shared/EmptyState'
import { CalendarDays } from 'lucide-react'

const STATUS_LABELS = Object.fromEntries(
  Object.entries(BOOKING_STATUS_META).map(([k, v]) => [k, v.shortLabel])
) as Record<string, string>
const STATUS_COLORS = Object.fromEntries(
  Object.entries(BOOKING_STATUS_META).map(([k, v]) => [k, v.colorClass])
) as Record<string, string>

export default function MasterBookingsPage() {
  return (
    <Suspense>
      <MasterBookingsPageInner />
    </Suspense>
  )
}

function MasterBookingsPageInner() {
  const [statusFilter, setStatusFilter] = useState('all')
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null)
  const apiStatus = statusFilter === 'all' ? undefined : statusFilter
  const { data: bookings, isLoading, refetch } = useBookings(apiStatus ?? true)
  const confirm = useConfirmBooking()
  const complete = useCompleteBooking()
  const noShow = useNoShow()
  const arrive = useArriveBooking()

  useOpenBookingFromQuery({
    bookings,
    isLoading,
    setSelectedBooking,
    activeStatuses: [],
  })

  const filtered = (bookings ?? [])
    .sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime())

  return (
    <PullToRefreshWrapper onRefresh={async () => { await refetch() }} page="master_bookings">
    <div className="space-y-4">
      <PageHeader title="Записи" />

      <div className="flex flex-wrap gap-1">
        {['all', ...Object.keys(STATUS_LABELS)].map((s) => (
          <Button key={s} variant={statusFilter === s ? 'default' : 'outline'}
            size="sm" className="rounded-xl" onClick={() => setStatusFilter(s)}>
            {s === 'all' ? 'Все' : STATUS_LABELS[s]}
          </Button>
        ))}
      </div>

      {/* Mobile cards */}
      <div className="space-y-3 md:hidden">
        {isLoading && Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-full rounded-2xl" />
        ))}
        {filtered.map((b) => (
          <BookingMobileCard
            key={b.id}
            booking={b}
            onTap={() => setSelectedBooking(b)}
            onConfirm={() => confirm.mutate(b.id)}
            onArrive={() => arrive.mutate(b.id)}
            onComplete={() => complete.mutate(b.id)}
            onNoShow={() => noShow.mutate(b.id)}
            confirming={confirm.isPending && confirm.variables === b.id}
            arriving={arrive.isPending && arrive.variables === b.id}
            completing={complete.isPending && complete.variables === b.id}
            noShowing={noShow.isPending && noShow.variables === b.id}
          />
        ))}
        {!isLoading && filtered.length === 0 && (
          <EmptyState
            icon={<CalendarDays size={24} />}
            title="Записей пока нет"
            description="Заполните профиль и добавьте услуги — клиенты смогут к вам записаться"
            page="master_bookings"
            data-testid="master-bookings-empty"
          />
        )}
      </div>

      {/* Desktop table */}
      <div className="hidden md:block rounded-2xl border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[600px]">
            <thead className="bg-secondary/50">
              <tr>
                {['Услуга', 'Дата и время', 'Статус', 'Действия'].map((h) => (
                  <th key={h} scope="col" className="px-4 py-3 text-left font-medium text-muted-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {isLoading && Array.from({ length: 6 }).map((_, i) => (
                <tr key={i}>{Array.from({ length: 4 }).map((_, j) => (
                  <td key={j} className="px-4 py-3"><Skeleton className="h-4 w-24" /></td>
                ))}</tr>
              ))}
              {filtered.map((b) => (
                <tr key={b.id} data-testid={`master-bookings-row-${b.id}`} className="hover:bg-muted/30 transition-colors duration-[--duration-micro]">
                  <td data-testid="master-bookings-row-service" className="px-4 py-3 font-medium">{b.serviceTitle}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {new Date(b.startsAt).toLocaleString('ru-RU', {
                      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
                    })}
                  </td>
                  <td className="px-4 py-3">
                    <span data-testid="master-bookings-row-status" className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[b.status]}`}>
                      {STATUS_LABELS[b.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      {b.status === 'PENDING' && (
                        <Button data-testid="master-bookings-confirm-btn" size="sm" className="rounded-lg text-xs"
                          onClick={() => confirm.mutate(b.id)} disabled={confirm.isPending}>
                          Подтвердить
                        </Button>
                      )}
                      {b.status === 'CONFIRMED' && (
                        <>
                          <Button size="sm" className="rounded-lg text-xs"
                            onClick={() => arrive.mutate(b.id)} disabled={arrive.isPending && arrive.variables === b.id}>
                            Пришёл
                          </Button>
                          <Button size="sm" variant="outline" className="rounded-lg text-xs"
                            onClick={() => noShow.mutate(b.id)} disabled={noShow.isPending && noShow.variables === b.id}>
                            Неявка
                          </Button>
                        </>
                      )}
                      {b.status === 'CLIENT_ARRIVED' && (
                        <Button size="sm" className="rounded-lg text-xs"
                          onClick={() => complete.mutate(b.id)} disabled={complete.isPending && complete.variables === b.id}>
                          Завершить
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!isLoading && filtered.length === 0 && (
          <EmptyState
            icon={<CalendarDays size={24} />}
            title="Записей пока нет"
            description="Заполните профиль и добавьте услуги — клиенты смогут к вам записаться"
            page="master_bookings"
            data-testid="master-bookings-empty"
          />
        )}
      </div>

      <BookingDetailSheet
        booking={selectedBooking}
        open={!!selectedBooking}
        onOpenChange={(v) => { if (!v) setSelectedBooking(null) }}
        role="MASTER"
      />
    </div>
    </PullToRefreshWrapper>
  )
}

function BookingMobileCard({
  booking,
  onTap,
  onConfirm,
  onArrive,
  onComplete,
  onNoShow,
  confirming,
  arriving,
  completing,
  noShowing,
}: {
  booking: Booking
  onTap?: () => void
  onConfirm: () => void
  onArrive: () => void
  onComplete: () => void
  onNoShow: () => void
  confirming: boolean
  arriving: boolean
  completing: boolean
  noShowing: boolean
}) {
  const date = new Date(booking.startsAt).toLocaleString('ru-RU', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  })

  return (
    <div
      data-testid={`master-bookings-row-${booking.id}`}
      role={onTap ? 'button' : undefined}
      tabIndex={onTap ? 0 : undefined}
      onClick={onTap}
      onKeyDown={onTap ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap() } } : undefined}
      className={cn('rounded-2xl border bg-card p-4 space-y-3', onTap && 'cursor-pointer hover:shadow-md transition-shadow')}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p data-testid="master-bookings-row-service" className="font-medium truncate">{booking.serviceTitle}</p>
          <p className="text-sm text-muted-foreground">{date}</p>
        </div>
        <Badge
          data-testid="master-bookings-row-status"
          className={`shrink-0 text-xs ${STATUS_COLORS[booking.status]}`}
        >
          {STATUS_LABELS[booking.status]}
        </Badge>
      </div>
      {(booking.status === 'PENDING' || booking.status === 'CONFIRMED' || booking.status === 'CLIENT_ARRIVED') && (
        <div className="flex gap-2">
          {booking.status === 'PENDING' && (
            <Button data-testid="master-bookings-confirm-btn" className="flex-1 rounded-xl" onClick={onConfirm} disabled={confirming}>
              Подтвердить
            </Button>
          )}
          {booking.status === 'CONFIRMED' && (
            <>
              <Button className="flex-1 rounded-xl" onClick={onArrive} disabled={arriving}>
                Пришёл
              </Button>
              <Button variant="outline" className="flex-1 rounded-xl" onClick={onNoShow} disabled={noShowing}>
                Неявка
              </Button>
            </>
          )}
          {booking.status === 'CLIENT_ARRIVED' && (
            <Button className="flex-1 rounded-xl" onClick={onComplete} disabled={completing}>
              Завершить
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
