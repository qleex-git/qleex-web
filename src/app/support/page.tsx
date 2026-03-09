'use client'

import { useQuery } from '@tanstack/react-query'
import { supportApi } from '@/lib/admin-api'
import { Skeleton } from '@/components/ui/skeleton'
import { CalendarDays, Users, MessageSquare } from 'lucide-react'
import Link from 'next/link'

export default function SupportDashboardPage() {
  const { data: bookings, isLoading } = useQuery({
    queryKey: ['support', 'bookings', 0],
    queryFn: () => supportApi.listBookings(0).then((r) => r.data.data ?? []),
  })

  const pending = bookings?.filter((b) => b.status === 'PENDING') ?? []
  const confirmed = bookings?.filter((b) => b.status === 'CONFIRMED') ?? []

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Поддержка — Дашборд</h1>

      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-2xl border bg-card p-5">
          <div className="flex items-center gap-2 mb-2">
            <CalendarDays size={16} className="text-yellow-500" />
            <span className="text-sm text-muted-foreground">Ожидают подтверждения</span>
          </div>
          {isLoading ? <Skeleton className="h-8 w-12" /> : <p className="text-3xl font-bold">{pending.length}</p>}
        </div>
        <div className="rounded-2xl border bg-card p-5">
          <div className="flex items-center gap-2 mb-2">
            <CalendarDays size={16} className="text-green-500" />
            <span className="text-sm text-muted-foreground">Подтверждённых</span>
          </div>
          {isLoading ? <Skeleton className="h-8 w-12" /> : <p className="text-3xl font-bold">{confirmed.length}</p>}
        </div>
      </div>

      {/* Quick links */}
      <div className="grid grid-cols-3 gap-3">
        <Link href="/support/bookings">
          <div className="rounded-2xl border bg-card p-4 flex items-center gap-3 hover:bg-muted/40 transition-colors cursor-pointer">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <CalendarDays size={18} className="text-primary" />
            </div>
            <div>
              <p className="font-medium text-sm">Все записи</p>
              <p className="text-xs text-muted-foreground">Просмотр и поиск</p>
            </div>
          </div>
        </Link>
        <Link href="/support/users">
          <div className="rounded-2xl border bg-card p-4 flex items-center gap-3 hover:bg-muted/40 transition-colors cursor-pointer">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <Users size={18} className="text-primary" />
            </div>
            <div>
              <p className="font-medium text-sm">Пользователи</p>
              <p className="text-xs text-muted-foreground">Поиск по телефону</p>
            </div>
          </div>
        </Link>
        <Link href="/support/tickets">
          <div className="rounded-2xl border bg-card p-4 flex items-center gap-3 hover:bg-muted/40 transition-colors cursor-pointer">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <MessageSquare size={18} className="text-primary" />
            </div>
            <div>
              <p className="font-medium text-sm">Тикеты</p>
              <p className="text-xs text-muted-foreground">Обращения пользователей</p>
            </div>
          </div>
        </Link>
      </div>

      {/* Recent bookings needing attention */}
      {pending.length > 0 && (
        <div>
          <h2 className="font-semibold mb-3">Требуют внимания</h2>
          <div className="rounded-2xl border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  {['Мастер', 'Услуга', 'Дата записи'].map((h) => (
                    <th key={h} className="px-4 py-3 text-left font-medium text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {pending.slice(0, 5).map((b) => (
                  <tr key={b.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3 font-medium">{b.masterName}</td>
                    <td className="px-4 py-3 text-muted-foreground">{b.serviceTitle}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {new Date(b.startsAt).toLocaleString('ru-RU', {
                        day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
