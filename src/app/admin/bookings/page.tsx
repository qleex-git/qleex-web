'use client'

import { Suspense, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams, useRouter, usePathname } from 'next/navigation'
import { adminApi } from '@/lib/admin-api'
import { useFilterParams, enumCodec, stringCodec, numberCodec } from '@/hooks/useFilterParams'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { BookingChatViewer } from '@/components/admin/BookingChatViewer'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { DataSurface } from '@/components/shared/DataSurface'
import { EmptyState } from '@/components/shared/EmptyState'
import { MobileDataCard } from '@/components/shared/MobileDataCard'
import { FilterDrawer } from '@/components/shared/FilterDrawer'
import { SplitViewLayout } from '@/components/layout/SplitViewLayout'
import { PageHeader } from '@/components/layout/PageHeader'
import { Search, Calendar, Clock, User, CreditCard, ChevronLeft, ChevronRight } from 'lucide-react'
import { getBookingStatusMeta } from '@/features/bookings/statusMeta'
import { formatDateTimeInTz } from '@/lib/format'

const STATUSES = ['all', 'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']

function AdminBookingsContent() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const selectedId = searchParams.get('selected')

  const { filters, setFilter, activeCount } = useFilterParams({
    codecs: {
      status: enumCodec(['all', 'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'] as const, 'all'),
      q: stringCodec(''),
      page: numberCodec(0),
    },
    debounceKeys: ['q'],
  })
  const page = filters.page

  const { data: bookings, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'bookings', page],
    queryFn: () => adminApi.listBookings(page).then((r) => r.data.data ?? []),
  })

  const filtered = (bookings ?? []).filter((b) => {
    if (filters.status !== 'all' && b.status !== filters.status) return false
    if (filters.q.trim()) {
      const q = filters.q.toLowerCase()
      return b.masterName.toLowerCase().includes(q) || b.serviceTitle.toLowerCase().includes(q)
    }
    return true
  })

  const selectedBooking = useMemo(
    () => selectedId ? filtered.find((b) => b.id === selectedId) ?? null : null,
    [selectedId, filtered],
  )

  function selectBooking(id: string | null) {
    const params = new URLSearchParams(searchParams.toString())
    if (id) params.set('selected', id); else params.delete('selected')
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
  }

  // activeCount comes from useFilterParams

  if (isError && !bookings) return <QueryErrorCard onRetry={() => void refetch()} />

  const filterBar = (
    <FilterDrawer activeCount={activeCount}>
      <div className="relative flex-1 min-w-48">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
        <Input value={filters.q} onChange={(e) => setFilter('q', e.target.value)}
          placeholder="Поиск по мастеру, услуге..." className="pl-8 rounded-xl h-9" />
      </div>
      <div className="flex flex-wrap gap-1">
        {STATUSES.map((s) => (
          <Button key={s} variant={filters.status === s ? 'default' : 'outline'} size="sm"
            className="rounded-xl h-9" onClick={() => setFilter('status', s as typeof filters.status)}>
            {s === 'all' ? 'Все' : getBookingStatusMeta(s).shortLabel}
          </Button>
        ))}
      </div>
    </FilterDrawer>
  )

  function dur(b: { startsAt: string; endsAt: string }) {
    return Math.round((new Date(b.endsAt).getTime() - new Date(b.startsAt).getTime()) / 60000)
  }

  const list = (
    <div className="space-y-4">
      <PageHeader title="Записи" />
      <DataSurface
        items={filtered}
        isLoading={isLoading}
        emptyState={<EmptyState size="inline" title="Записи не найдены" />}
        toolbar={filterBar}
        density="compact"
        ariaLabel="Записи"
        renderCard={(b) => (
          <MobileDataCard
            key={b.id}
            title={b.masterName}
            subtitle={b.serviceTitle}
            status={{ label: getBookingStatusMeta(b.status).shortLabel, variant: getBookingStatusMeta(b.status).variant }}
            metadata={[
              { icon: Calendar, label: formatDateTimeInTz(b.startsAt, b.master?.timezone) },
              { icon: Clock, label: `${dur(b)} мин` },
            ]}
            onClick={() => selectBooking(b.id)}
          />
        )}
        renderTable={() => (
          <div className="rounded-2xl border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-surface-tinted">
                <tr>
                  {['Мастер', 'Услуга', 'Дата', 'Длит.', 'Статус', 'Создана'].map((h) => (
                    <th key={h} className="px-3 py-2 text-left font-medium text-xs text-text-muted">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((b) => (
                  <tr key={b.id}
                    className={`hover:bg-surface-tinted/50 transition-colors cursor-pointer ${selectedId === b.id ? 'bg-primary/5' : ''}`}
                    aria-selected={selectedId === b.id}
                    onClick={() => selectBooking(b.id)}>
                    <td className="px-3 py-2 font-medium text-sm">{b.masterName}</td>
                    <td className="px-3 py-2 text-text-muted text-sm">{b.serviceTitle}</td>
                    <td className="px-3 py-2 text-text-muted text-sm">
                      {formatDateTimeInTz(b.startsAt, b.master?.timezone)}
                    </td>
                    <td className="px-3 py-2 text-text-muted text-sm">{dur(b)} мин</td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-medium ${getBookingStatusMeta(b.status).colorClass}`}>
                        {getBookingStatusMeta(b.status).shortLabel}
                      </span>
                    </td>
                    {/* F100: createdAt is server-UTC. Render in UTC (with explicit suffix) instead of viewer's local — matches the audit log style and avoids 7h drift for non-Moscow admins. */}
                    <td className="px-3 py-2 text-text-muted text-sm">{new Date(b.createdAt).toLocaleDateString('ru-RU', { timeZone: 'UTC' })} UTC</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      />
      {/* Pagination controls */}
      <div className="flex items-center justify-between pt-4">
        <Button variant="outline" size="sm" className="rounded-xl"
          disabled={page === 0} onClick={() => setFilter('page', Math.max(0, page - 1))}>
          <ChevronLeft size={14} className="mr-1" /> Назад
        </Button>
        <span className="text-xs text-text-muted">Страница {page + 1}</span>
        <Button variant="outline" size="sm" className="rounded-xl"
          disabled={(bookings ?? []).length < 50} onClick={() => setFilter('page', page + 1)}>
          Вперёд <ChevronRight size={14} className="ml-1" />
        </Button>
      </div>
    </div>
  )

  const detail = selectedBooking ? (
    <div className="p-4 space-y-4">
      {/* Header: name + prominent status */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold text-xl truncate">{selectedBooking.masterName}</h2>
        <Badge variant={getBookingStatusMeta(selectedBooking.status).variant} className="shrink-0 text-xs">
          {getBookingStatusMeta(selectedBooking.status).shortLabel}
        </Badge>
      </div>

      {/* Service + datetime */}
      <div className="space-y-2 text-sm border-b pb-3">
        <div className="flex items-center gap-2 text-text-muted">
          <User className="h-4 w-4 shrink-0" /> {selectedBooking.serviceTitle}
        </div>
        <div className="flex items-center gap-2 text-text-muted">
          <Calendar className="h-4 w-4 shrink-0" />
          {formatDateTimeInTz(selectedBooking.startsAt, selectedBooking.master?.timezone, 'long')}
          {' — '}
          {new Date(selectedBooking.endsAt).toLocaleString('ru-RU', {
            hour: '2-digit', minute: '2-digit', timeZone: selectedBooking.master?.timezone || 'Europe/Moscow',
          })}
        </div>
        <div className="flex items-center gap-2 text-text-muted">
          <Clock className="h-4 w-4 shrink-0" /> {dur(selectedBooking)} мин
        </div>
      </div>

      {/* Payment */}
      {(selectedBooking.paymentStatus || selectedBooking.paymentMode) && (
        <div className="space-y-1 text-sm border-b pb-3">
          {selectedBooking.paymentStatus && (
            <div className="flex items-center gap-2 text-text-muted">
              <CreditCard className="h-4 w-4 shrink-0" /> Оплата: {selectedBooking.paymentStatus}
            </div>
          )}
          {selectedBooking.paymentMode && (
            <div className="flex items-center gap-2 text-text-muted">
              <CreditCard className="h-4 w-4 shrink-0" /> Режим: {selectedBooking.paymentMode}
            </div>
          )}
        </div>
      )}

      {/* Meta */}
      <div className="text-xs text-text-muted">
        <p className="font-mono select-all">ID: {selectedBooking.id}</p>
        <p className="mt-1">Создана: {new Date(selectedBooking.createdAt).toLocaleString('ru-RU', { timeZone: 'UTC' })} UTC</p>
      </div>

      <BookingChatViewer key={selectedBooking.id} bookingId={selectedBooking.id} />
    </div>
  ) : null

  return (
    <SplitViewLayout
      list={list}
      detail={detail}
      selectedId={selectedId}
      onSelect={selectBooking}
      detailOpen={!!selectedBooking}
      onDetailClose={() => selectBooking(null)}
      detailTitle={selectedBooking?.masterName ?? ''}
      emptyDetail={
        <div className="text-center text-sm text-text-muted py-12">
          Выберите запись для просмотра
        </div>
      }
    />
  )
}

export default function AdminBookingsPage() {
  return (
    <Suspense fallback={<div className="p-4" />}>
      <AdminBookingsContent />
    </Suspense>
  )
}
