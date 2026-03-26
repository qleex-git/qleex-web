'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supportApi } from '@/lib/admin-api'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { DataSurface } from '@/components/shared/DataSurface'
import { MobileDataCard } from '@/components/shared/MobileDataCard'
import { FilterDrawer } from '@/components/shared/FilterDrawer'
import { PageHeader } from '@/components/layout/PageHeader'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { Badge } from '@/components/ui/badge'
import { useFilterParams, enumCodec, stringCodec } from '@/hooks/useFilterParams'
import { Search, Calendar, Clock, User } from 'lucide-react'
import { getBookingStatusMeta } from '@/features/bookings/statusMeta'

const STATUSES = ['all', 'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Booking = any

export default function SupportBookingsPage() {
  const { filters, setFilter, activeCount } = useFilterParams({
    codecs: {
      status: enumCodec(['all', 'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'] as const, 'all'),
      q: stringCodec(''),
    },
    debounceKeys: ['q'],
  })
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null)

  const { data: bookings, isLoading, isError, refetch } = useQuery({
    queryKey: ['support', 'bookings', 0],
    queryFn: () => supportApi.listBookings(0).then((r) => r.data.data ?? []),
  })

  if (isError && !bookings) return <QueryErrorCard onRetry={() => void refetch()} />

  const filtered = (bookings ?? []).filter((b) => {
    if (filters.status !== 'all' && b.status !== filters.status) return false
    if (filters.q.trim()) {
      const q = filters.q.toLowerCase()
      return b.masterName.toLowerCase().includes(q) || b.serviceTitle.toLowerCase().includes(q)
    }
    return true
  })

  return (
    <div className="space-y-4">
      <PageHeader title="Записи" />

      <DataSurface
        items={filtered}
        isLoading={isLoading}
        emptyState={<div className="py-12 text-center text-muted-foreground">Записи не найдены</div>}
        density="compact"
        ariaLabel="Записи"
        toolbar={
          <FilterDrawer activeCount={activeCount}>
            <div className="relative flex-1 min-w-48">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input value={filters.q} onChange={(e) => setFilter('q', e.target.value)}
                placeholder="Поиск по мастеру, услуге..." className="pl-8 rounded-xl h-9" />
            </div>
            <div className="flex flex-wrap gap-1">
              {STATUSES.map((s) => (
                <Button key={s} variant={filters.status === s ? 'default' : 'outline'}
                  size="sm" className="rounded-xl h-9" onClick={() => setFilter('status', s as typeof filters.status)}>
                  {s === 'all' ? 'Все' : getBookingStatusMeta(s).shortLabel}
                </Button>
              ))}
            </div>
          </FilterDrawer>
        }
        renderCard={(b) => (
          <MobileDataCard
            key={b.id}
            title={b.masterName}
            subtitle={b.serviceTitle}
            status={{ label: getBookingStatusMeta(b.status).shortLabel, variant: getBookingStatusMeta(b.status).variant }}
            metadata={[{
              icon: Calendar,
              label: new Date(b.startsAt).toLocaleString('ru-RU', {
                day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
              }),
            }]}
            onClick={() => setSelectedBooking(b)}
          />
        )}
        renderTable={() => (
          <div className="rounded-2xl border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-secondary/50">
                <tr>
                  {['Мастер', 'Услуга', 'Дата', 'Статус'].map((h) => (
                    <th key={h} className="px-3 py-2 text-left font-medium text-xs text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((b) => (
                  <tr key={b.id} className="hover:bg-muted/30 transition-colors duration-[--duration-micro]">
                    <td className="px-3 py-2 font-medium text-sm">{b.masterName}</td>
                    <td className="px-3 py-2 text-muted-foreground text-sm">{b.serviceTitle}</td>
                    <td className="px-3 py-2 text-muted-foreground text-sm">
                      {new Date(b.startsAt).toLocaleString('ru-RU', {
                        day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
                      })}
                    </td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-medium ${getBookingStatusMeta(b.status).colorClass}`}>
                        {getBookingStatusMeta(b.status).shortLabel}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      />

      {/* Booking detail sheet */}
      <ResponsiveSheet
        open={!!selectedBooking}
        onOpenChange={(open) => { if (!open) setSelectedBooking(null) }}
        title={selectedBooking?.masterName ?? 'Запись'}
        context="support-booking-detail"
      >
        {selectedBooking && (() => {
          const dur = Math.round((new Date(selectedBooking.endsAt).getTime() - new Date(selectedBooking.startsAt).getTime()) / 60000)
          return (
            <div className="space-y-4 px-1">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">{selectedBooking.masterName}</h3>
                <Badge variant={getBookingStatusMeta(selectedBooking.status).variant}>
                  {getBookingStatusMeta(selectedBooking.status).shortLabel}
                </Badge>
              </div>
              <div className="space-y-2 text-sm">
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
                  <Clock className="h-4 w-4 shrink-0" /> {dur} мин
                </div>
              </div>
              <div className="text-xs text-muted-foreground pt-2 border-t">
                <p>Создана: {new Date(selectedBooking.createdAt).toLocaleDateString('ru-RU')}</p>
                <p className="font-mono mt-1">ID: {selectedBooking.id}</p>
              </div>
            </div>
          )
        })()}
      </ResponsiveSheet>
    </div>
  )
}
