'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { adminApi } from '@/lib/admin-api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { DataSurface } from '@/components/shared/DataSurface'
import { MobileDataCard } from '@/components/shared/MobileDataCard'
import { FilterDrawer } from '@/components/shared/FilterDrawer'
import { PageHeader } from '@/components/layout/PageHeader'
import { Search, Calendar, Clock } from 'lucide-react'

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Ожидает',
  CONFIRMED: 'Подтверждена',
  COMPLETED: 'Завершена',
  CANCELLED: 'Отменена',
  NO_SHOW: 'Неявка',
}
const STATUS_COLORS: Record<string, string> = {
  PENDING: 'bg-yellow-100 text-yellow-700',
  CONFIRMED: 'bg-green-100 text-green-700',
  COMPLETED: 'bg-blue-100 text-blue-700',
  CANCELLED: 'bg-red-100 text-red-700',
  NO_SHOW: 'bg-gray-100 text-gray-700',
}
const STATUS_BADGE_VARIANT: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  PENDING: 'outline',
  CONFIRMED: 'default',
  COMPLETED: 'secondary',
  CANCELLED: 'destructive',
  NO_SHOW: 'outline',
}
const STATUSES = ['all', 'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']

export default function AdminBookingsPage() {
  const [statusFilter, setStatusFilter] = useState('all')
  const [query, setQuery] = useState('')

  const { data: bookings, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'bookings', 0],
    queryFn: () => adminApi.listBookings(0).then((r) => r.data.data ?? []),
  })

  const filtered = (bookings ?? []).filter((b) => {
    if (statusFilter !== 'all' && b.status !== statusFilter) return false
    if (query.trim()) {
      const q = query.toLowerCase()
      return b.masterName.toLowerCase().includes(q) || b.serviceTitle.toLowerCase().includes(q)
    }
    return true
  })

  const activeFilterCount = (statusFilter !== 'all' ? 1 : 0) + (query.trim() ? 1 : 0)

  if (isError && !bookings) return <QueryErrorCard onRetry={() => void refetch()} />

  const filterBar = (
    <FilterDrawer activeCount={activeFilterCount}>
      <div className="relative flex-1 min-w-48">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Поиск по мастеру, услуге..."
          className="pl-8 rounded-xl h-9"
        />
      </div>
      <div className="flex flex-wrap gap-1">
        {STATUSES.map((s) => (
          <Button
            key={s}
            variant={statusFilter === s ? 'default' : 'outline'}
            size="sm"
            className="rounded-xl h-9"
            onClick={() => setStatusFilter(s)}
          >
            {s === 'all' ? 'Все' : STATUS_LABELS[s]}
          </Button>
        ))}
      </div>
    </FilterDrawer>
  )

  return (
    <div className="space-y-4">
      <PageHeader title="Записи" />

      <DataSurface
        items={filtered}
        isLoading={isLoading}
        isEmpty={filtered.length === 0}
        emptyState={<div className="py-12 text-center text-muted-foreground">Записи не найдены</div>}
        toolbar={filterBar}
        density="compact"
        ariaLabel="Записи"
        renderCard={(b) => {
          const dur = Math.round((new Date(b.endsAt).getTime() - new Date(b.startsAt).getTime()) / 60000)
          return (
            <MobileDataCard
              key={b.id}
              title={b.masterName}
              subtitle={b.serviceTitle}
              status={{
                label: STATUS_LABELS[b.status],
                variant: STATUS_BADGE_VARIANT[b.status] ?? 'outline',
              }}
              metadata={[
                {
                  icon: Calendar,
                  label: new Date(b.startsAt).toLocaleString('ru-RU', {
                    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
                  }),
                },
                { icon: Clock, label: `${dur} мин` },
              ]}
            />
          )
        }}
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
                {filtered.map((b) => {
                  const dur = Math.round((new Date(b.endsAt).getTime() - new Date(b.startsAt).getTime()) / 60000)
                  return (
                    <tr key={b.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-3 py-2 font-medium text-sm">{b.masterName}</td>
                      <td className="px-3 py-2 text-muted-foreground text-sm">{b.serviceTitle}</td>
                      <td className="px-3 py-2 text-muted-foreground text-sm">
                        {new Date(b.startsAt).toLocaleString('ru-RU', {
                          day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
                        })}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground text-sm">{dur} мин</td>
                      <td className="px-3 py-2">
                        <span className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[b.status]}`}>
                          {STATUS_LABELS[b.status]}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-muted-foreground text-sm">
                        {new Date(b.createdAt).toLocaleDateString('ru-RU')}
                      </td>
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
