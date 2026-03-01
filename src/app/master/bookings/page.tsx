'use client'

import { useState } from 'react'
import { useBookings, useConfirmBooking, useCompleteBooking, useNoShow } from '@/hooks/useBookings'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Ожидает', CONFIRMED: 'Подтверждена', COMPLETED: 'Завершена',
  CANCELLED: 'Отменена', NO_SHOW: 'Неявка',
}
const STATUS_COLORS: Record<string, string> = {
  PENDING: 'bg-yellow-100 text-yellow-700', CONFIRMED: 'bg-green-100 text-green-700',
  COMPLETED: 'bg-blue-100 text-blue-700', CANCELLED: 'bg-red-100 text-red-700',
  NO_SHOW: 'bg-gray-100 text-gray-700',
}

export default function MasterBookingsPage() {
  const [statusFilter, setStatusFilter] = useState('all')
  const { data: bookings, isLoading } = useBookings()
  const confirm = useConfirmBooking()
  const complete = useCompleteBooking()
  const noShow = useNoShow()

  const filtered = (bookings ?? []).filter((b) =>
    statusFilter === 'all' || b.status === statusFilter
  ).sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime())

  return (
    <div className="space-y-4">
      <h1 data-testid="master-bookings-heading" className="text-2xl font-bold">Записи</h1>

      <div className="flex flex-wrap gap-1">
        {['all', ...Object.keys(STATUS_LABELS)].map((s) => (
          <Button key={s} variant={statusFilter === s ? 'default' : 'outline'}
            size="sm" className="rounded-xl h-9" onClick={() => setStatusFilter(s)}>
            {s === 'all' ? 'Все' : STATUS_LABELS[s]}
          </Button>
        ))}
      </div>

      <div className="rounded-2xl border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              {['Услуга', 'Дата и время', 'Статус', 'Действия'].map((h) => (
                <th key={h} className="px-4 py-3 text-left font-medium text-muted-foreground">{h}</th>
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
              <tr key={b.id} data-testid={`master-bookings-row-${b.id}`} className="hover:bg-muted/30 transition-colors">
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
                      <Button data-testid="master-bookings-confirm-btn" size="sm" className="rounded-lg h-7 text-xs"
                        onClick={() => confirm.mutate(b.id)} disabled={confirm.isPending}>
                        Подтвердить
                      </Button>
                    )}
                    {b.status === 'CONFIRMED' && (
                      <>
                        <Button size="sm" className="rounded-lg h-7 text-xs"
                          onClick={() => complete.mutate(b.id)} disabled={complete.isPending}>
                          Завершить
                        </Button>
                        <Button size="sm" variant="outline" className="rounded-lg h-7 text-xs"
                          onClick={() => noShow.mutate(b.id)} disabled={noShow.isPending}>
                          Неявка
                        </Button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!isLoading && filtered.length === 0 && (
          <div data-testid="master-bookings-empty" className="py-12 text-center text-muted-foreground">Записей нет</div>
        )}
      </div>
    </div>
  )
}
