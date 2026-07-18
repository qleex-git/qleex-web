'use client'

import { Suspense, useState } from 'react'
import { useBookings, useConfirmBooking, useCompleteBooking, useNoShow, useArriveBooking } from '@/hooks/useBookings'
import { BOOKING_STATUS_META } from '@/features/bookings/statusMeta'
import { PageHeader } from '@/components/layout/PageHeader'
import { BookingDetailSheet } from '@/components/shared/BookingDetailSheet'
import { PullToRefreshWrapper } from '@/components/shared/PullToRefreshWrapper'
import { cn } from '@/lib/utils'
import type { Booking } from '@/types/api'
import { useOpenBookingFromQuery } from '@/hooks/useOpenBookingFromQuery'
import { EmptyState } from '@/components/shared/EmptyState'
import { CalendarDays } from 'lucide-react'

const STATUS_LABELS = Object.fromEntries(
  Object.entries(BOOKING_STATUS_META).map(([k, v]) => [k, v.shortLabel]),
) as Record<string, string>
const STATUS_COLORS = Object.fromEntries(
  Object.entries(BOOKING_STATUS_META).map(([k, v]) => [k, v.colorClass]),
) as Record<string, string>

// F98: a minimal skeleton fallback so the route does not paint blank while
// `useSearchParams` resolves on the client. Inner page has its own
// `isLoading` skeleton; this only covers the brief useSearchParams window.
function MasterBookingsPageFallback() {
  return (
    <div className="space-y-5">
      <div className="h-8 w-32 rounded-lg motion-shimmer" />
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 w-full rounded-2xl motion-shimmer" />
        ))}
      </div>
    </div>
  )
}

export default function MasterBookingsPage() {
  return (
    <Suspense fallback={<MasterBookingsPageFallback />}>
      <MasterBookingsPageInner />
    </Suspense>
  )
}

function MasterBookingsPageInner() {
  const [statusFilter, setStatusFilter] = useState('all')
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null)
  const apiStatus = statusFilter === 'all' ? undefined : statusFilter
  const { data: bookings, isLoading, isFetching, refetch } = useBookings(apiStatus)
  const confirm = useConfirmBooking()
  const complete = useCompleteBooking()
  const noShow = useNoShow()
  const arrive = useArriveBooking()

  useOpenBookingFromQuery({ bookings, isLoading, setSelectedBooking, activeStatuses: [] })

  // Switching the status filter swaps the query key; if that key was cached the
  // refetch keeps `isLoading` false, so the OLD rows linger. Gate the skeleton on
  // isFetching too and suppress the stale list while the new status loads.
  const showSkeleton = isLoading || isFetching
  const filtered = (showSkeleton ? [] : (bookings ?? []))
    .sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime())

  return (
    <PullToRefreshWrapper onRefresh={async () => { await refetch() }} page="master_bookings">
      <div className="space-y-5">
        <PageHeader title="Записи" />

        {/* Status filter pills */}
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Фильтр по статусу">
          {['all', ...Object.keys(STATUS_LABELS)].map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              aria-pressed={statusFilter === s}
              className={cn(
                'rounded-full px-4 py-2 text-[13px] font-medium transition-all',
                statusFilter === s
                  ? 'bg-primary text-white'
                  : 'border border-border-rest bg-card text-text-secondary hover:bg-surface-tinted',
              )}
            >
              {s === 'all' ? 'Все' : STATUS_LABELS[s]}
            </button>
          ))}
        </div>

        {/* Mobile cards */}
        <div className="space-y-3 md:hidden">
          {showSkeleton && Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 w-full rounded-2xl motion-shimmer" />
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
          {!showSkeleton && filtered.length === 0 && (
            <EmptyState
              icon={<CalendarDays size={24} />}
              title="Записей пока нет"
              description="Заполните профиль и добавьте услуги — клиенты смогут к вам записаться"
              primaryAction={{ label: 'Заполнить профиль', href: '/master/profile' }}
              page="master_bookings"
              data-testid="master-bookings-empty"
            />
          )}
        </div>

        {/* Desktop table */}
        <div className="hidden md:block rounded-2xl border border-border-rest overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] min-w-[600px]">
              <thead className="bg-surface-tinted">
                <tr>
                  {['Услуга', 'Дата и время', 'Статус', 'Действия'].map((h) => (
                    <th key={h} scope="col" className="px-5 py-3 text-left text-[12px] font-medium text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-rest">
                {showSkeleton && Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>{Array.from({ length: 4 }).map((_, j) => (
                    // eslint-disable-next-line jsx-a11y/control-has-associated-label
                    <td key={j} className="px-5 py-3"><div className="h-4 w-24 rounded motion-shimmer" /></td>
                  ))}</tr>
                ))}
                {filtered.map((b) => (
                  <tr
                    key={b.id}
                    data-testid={`master-bookings-row-${b.id}`}
                    className="transition-colors hover:bg-surface-tinted/50 cursor-pointer"
                    onClick={() => setSelectedBooking(b)}
                  >
                    <td data-testid="master-bookings-row-service" className="px-5 py-3 font-medium text-foreground">{b.serviceTitle}</td>
                    <td className="px-5 py-3 text-muted-foreground">
                      {new Date(b.startsAt).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="px-5 py-3">
                      <span data-testid="master-bookings-row-status" className={cn('inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-medium', STATUS_COLORS[b.status])}>
                        {STATUS_LABELS[b.status]}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events */}
                      <div className="flex gap-1.5" onClick={(e) => e.stopPropagation()}>
                        {b.status === 'PENDING' && (
                          <button data-testid="master-bookings-confirm-btn" onClick={() => confirm.mutate(b.id)} disabled={confirm.isPending && confirm.variables === b.id}
                            className="rounded-full bg-primary px-3 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-primary/90 disabled:opacity-50">
                            Подтвердить
                          </button>
                        )}
                        {b.status === 'CONFIRMED' && (
                          <>
                            <button onClick={() => arrive.mutate(b.id)} disabled={arrive.isPending && arrive.variables === b.id}
                              className="rounded-full bg-primary px-3 py-1.5 text-[12px] font-medium text-white hover:bg-primary/90 disabled:opacity-50">
                              Пришёл
                            </button>
                            <button onClick={() => noShow.mutate(b.id)} disabled={noShow.isPending && noShow.variables === b.id}
                              className="rounded-full border border-border-rest px-3 py-1.5 text-[12px] font-medium text-text-secondary hover:bg-surface-tinted disabled:opacity-50">
                              Неявка
                            </button>
                          </>
                        )}
                        {b.status === 'CLIENT_ARRIVED' && (
                          <button onClick={() => complete.mutate(b.id)} disabled={complete.isPending && complete.variables === b.id}
                            className="rounded-full bg-foreground px-3 py-1.5 text-[12px] font-medium text-background hover:bg-foreground/90 disabled:opacity-50">
                            Завершить
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!showSkeleton && filtered.length === 0 && (
            <EmptyState icon={<CalendarDays size={24} />} title="Записей пока нет"
              description="Заполните профиль и добавьте услуги"
              primaryAction={{ label: 'Заполнить профиль', href: '/master/profile' }}
              page="master_bookings" data-testid="master-bookings-empty" />
          )}
        </div>

        <BookingDetailSheet
          booking={selectedBooking}
          open={!!selectedBooking}
          onOpenChange={(v) => { if (!v) setSelectedBooking(null) }}
          userRole="MASTER"
        />
      </div>
    </PullToRefreshWrapper>
  )
}

function BookingMobileCard({
  booking, onTap, onConfirm, onArrive, onComplete, onNoShow,
  confirming, arriving, completing, noShowing,
}: {
  booking: Booking; onTap?: () => void
  onConfirm: () => void; onArrive: () => void; onComplete: () => void; onNoShow: () => void
  confirming: boolean; arriving: boolean; completing: boolean; noShowing: boolean
}) {
  const date = new Date(booking.startsAt).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      data-testid={`master-bookings-row-${booking.id}`}
      role={onTap ? 'button' : undefined}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={onTap ? 0 : undefined}
      onClick={onTap}
      onKeyDown={onTap ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap() } } : undefined}
      className={cn('rounded-2xl border border-border-rest bg-card p-4 space-y-3', onTap && 'cursor-pointer transition-all hover:shadow-[var(--shadow-elevated)]')}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p data-testid="master-bookings-row-service" className="font-display text-[15px] font-semibold text-foreground truncate">{booking.serviceTitle}</p>
          <p className="text-[13px] text-muted-foreground">{date}</p>
        </div>
        <span
          data-testid="master-bookings-row-status"
          className={cn('shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium', STATUS_COLORS[booking.status])}
        >
          {STATUS_LABELS[booking.status]}
        </span>
      </div>
      {(booking.status === 'PENDING' || booking.status === 'CONFIRMED' || booking.status === 'CLIENT_ARRIVED') && (
        // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events
        <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
          {booking.status === 'PENDING' && (
            <button data-testid="master-bookings-confirm-btn" onClick={onConfirm} disabled={confirming}
              className="flex-1 rounded-full bg-primary py-2.5 text-[13px] font-bold text-white hover:bg-primary/90 disabled:opacity-50">
              Подтвердить
            </button>
          )}
          {booking.status === 'CONFIRMED' && (
            <>
              <button onClick={onArrive} disabled={arriving}
                className="flex-1 rounded-full bg-primary py-2.5 text-[13px] font-bold text-white hover:bg-primary/90 disabled:opacity-50">
                Пришёл
              </button>
              <button onClick={onNoShow} disabled={noShowing}
                className="flex-1 rounded-full border border-border-rest py-2.5 text-[13px] font-medium text-text-secondary hover:bg-surface-tinted disabled:opacity-50">
                Неявка
              </button>
            </>
          )}
          {booking.status === 'CLIENT_ARRIVED' && (
            <button onClick={onComplete} disabled={completing}
              className="flex-1 rounded-full bg-foreground py-2.5 text-[13px] font-bold text-background hover:bg-foreground/90 disabled:opacity-50">
              Завершить
            </button>
          )}
        </div>
      )}
    </div>
  )
}
