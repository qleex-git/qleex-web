'use client'

import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams, useRouter, usePathname } from 'next/navigation'
import { adminApi } from '@/lib/admin-api'
import { useFilterParams, enumCodec, stringCodec } from '@/hooks/useFilterParams'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { DataSurface } from '@/components/shared/DataSurface'
import { MobileDataCard } from '@/components/shared/MobileDataCard'
import { FilterDrawer } from '@/components/shared/FilterDrawer'
import { SplitViewLayout } from '@/components/layout/SplitViewLayout'
import { PageHeader } from '@/components/layout/PageHeader'
import { Search, Calendar, Clock, User, CreditCard } from 'lucide-react'

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Ожидает', CONFIRMED: 'Подтверждена', COMPLETED: 'Завершена',
  CANCELLED: 'Отменена', NO_SHOW: 'Неявка', CLIENT_ARRIVED: 'Клиент пришёл',
}
const STATUS_COLORS: Record<string, string> = {
  PENDING: 'bg-yellow-100 text-yellow-700', CONFIRMED: 'bg-green-100 text-green-700',
  COMPLETED: 'bg-blue-100 text-blue-700', CANCELLED: 'bg-red-100 text-red-700',
  NO_SHOW: 'bg-gray-100 text-gray-700', CLIENT_ARRIVED: 'bg-emerald-100 text-emerald-700',
}
const STATUS_BADGE_VARIANT: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  PENDING: 'outline', CONFIRMED: 'default', COMPLETED: 'secondary',
  CANCELLED: 'destructive', NO_SHOW: 'outline', CLIENT_ARRIVED: 'default',
}
const STATUSES = ['all', 'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']

export default function AdminBookingsPage() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const selectedId = searchParams.get('selected')

  const { filters, setFilter, activeCount } = useFilterParams({
    codecs: {
      status: enumCodec(['all', 'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'] as const, 'all'),
      q: stringCodec(''),
    },
    debounceKeys: ['q'],
  })

  const { data: bookings, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'bookings', 0],
    queryFn: () => adminApi.listBookings(0).then((r) => r.data.data ?? []),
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
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input value={filters.q} onChange={(e) => setFilter('q', e.target.value)}
          placeholder="Поиск по мастеру, услуге..." className="pl-8 rounded-xl h-9" />
      </div>
      <div className="flex flex-wrap gap-1">
        {STATUSES.map((s) => (
          <Button key={s} variant={filters.status === s ? 'default' : 'outline'} size="sm"
            className="rounded-xl h-9" onClick={() => setFilter('status', s as typeof filters.status)}>
            {s === 'all' ? 'Все' : STATUS_LABELS[s]}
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
        emptyState={<div className="py-12 text-center text-muted-foreground">Записи не найдены</div>}
        toolbar={filterBar}
        density="compact"
        ariaLabel="Записи"
        renderCard={(b) => (
          <MobileDataCard
            key={b.id}
            title={b.masterName}
            subtitle={b.serviceTitle}
            status={{ label: STATUS_LABELS[b.status], variant: STATUS_BADGE_VARIANT[b.status] ?? 'outline' }}
            metadata={[
              { icon: Calendar, label: new Date(b.startsAt).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) },
              { icon: Clock, label: `${dur(b)} мин` },
            ]}
            onClick={() => selectBooking(b.id)}
          />
        )}
        renderTable={() => (
          <div className="rounded-2xl border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  {['Мастер', 'Услуга', 'Дата', 'Длит.', 'Статус', 'Создана'].map((h) => (
                    <th key={h} className="px-3 py-2 text-left font-medium text-xs text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((b) => (
                  <tr key={b.id}
                    className={`hover:bg-muted/30 transition-colors cursor-pointer ${selectedId === b.id ? 'bg-primary/5' : ''}`}
                    aria-selected={selectedId === b.id}
                    onClick={() => selectBooking(b.id)}>
                    <td className="px-3 py-2 font-medium text-sm">{b.masterName}</td>
                    <td className="px-3 py-2 text-muted-foreground text-sm">{b.serviceTitle}</td>
                    <td className="px-3 py-2 text-muted-foreground text-sm">
                      {new Date(b.startsAt).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground text-sm">{dur(b)} мин</td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[b.status]}`}>
                        {STATUS_LABELS[b.status]}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground text-sm">{new Date(b.createdAt).toLocaleDateString('ru-RU')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      />
    </div>
  )

  const detail = selectedBooking ? (
    <div className="p-4 space-y-4">
      {/* Header: name + prominent status */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold text-lg truncate">{selectedBooking.masterName}</h2>
        <Badge variant={STATUS_BADGE_VARIANT[selectedBooking.status] ?? 'outline'} className="shrink-0 text-xs">
          {STATUS_LABELS[selectedBooking.status]}
        </Badge>
      </div>

      {/* Service + datetime */}
      <div className="space-y-2 text-sm border-b pb-3">
        <div className="flex items-center gap-2 text-muted-foreground">
          <User className="h-4 w-4 shrink-0" /> {selectedBooking.serviceTitle}
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Calendar className="h-4 w-4 shrink-0" />
          {new Date(selectedBooking.startsAt).toLocaleString('ru-RU', {
            weekday: 'short', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
          })}
          {' — '}
          {new Date(selectedBooking.endsAt).toLocaleString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Clock className="h-4 w-4 shrink-0" /> {dur(selectedBooking)} мин
        </div>
      </div>

      {/* Payment */}
      {(selectedBooking.paymentStatus || selectedBooking.paymentMode) && (
        <div className="space-y-1 text-sm border-b pb-3">
          {selectedBooking.paymentStatus && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <CreditCard className="h-4 w-4 shrink-0" /> Оплата: {selectedBooking.paymentStatus}
            </div>
          )}
          {selectedBooking.paymentMode && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <CreditCard className="h-4 w-4 shrink-0" /> Режим: {selectedBooking.paymentMode}
            </div>
          )}
        </div>
      )}

      {/* Meta */}
      <div className="text-xs text-muted-foreground">
        <p className="font-mono select-all">ID: {selectedBooking.id}</p>
        <p className="mt-1">Создана: {new Date(selectedBooking.createdAt).toLocaleString('ru-RU')}</p>
      </div>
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
        <div className="text-center text-sm text-muted-foreground py-12">
          Выберите запись для просмотра
        </div>
      }
    />
  )
}
