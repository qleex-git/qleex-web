'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supportApi } from '@/lib/admin-api'
import { TicketList } from '@/components/shared/TicketList'
import { DataSurface } from '@/components/shared/DataSurface'
import { FilterDrawer } from '@/components/shared/FilterDrawer'
import { PageHeader } from '@/components/layout/PageHeader'
import { useRouter } from 'next/navigation'

const STATUS_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '', label: 'Все статусы' },
  { value: 'OPEN', label: 'Открытые' },
  { value: 'IN_PROGRESS', label: 'В работе' },
  { value: 'RESOLVED', label: 'Решённые' },
  { value: 'CLOSED', label: 'Закрытые' },
]

const TYPE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '', label: 'Все типы' },
  { value: 'COMPLAINT', label: 'Жалобы' },
  { value: 'GENERAL', label: 'Вопросы' },
]

export default function SupportTicketsPage() {
  const router = useRouter()
  const [status, setStatus] = useState('')
  const [type, setType] = useState('')

  const { data: tickets, isLoading } = useQuery({
    queryKey: ['support', 'tickets', { status, type }],
    queryFn: () => supportApi.listTickets({
      ...(status ? { status } : {}),
      ...(type ? { type } : {}),
    }).then((r) => r.data.data ?? []),
  })

  const activeFilterCount = [status, type].filter(Boolean).length

  return (
    <div className="space-y-4">
      <PageHeader title="Тикеты" />

      <DataSurface
        items={tickets ?? []}
        isLoading={isLoading}
        emptyState={
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <p className="text-muted-foreground">Тикетов не найдено</p>
          </div>
        }
        toolbar={
          <FilterDrawer activeCount={activeFilterCount}>
            <select
              data-testid="status-filter"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="rounded-xl border border-input bg-background px-3 h-10 text-sm"
            >
              {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <select
              data-testid="type-filter"
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="rounded-xl border border-input bg-background px-3 h-10 text-sm"
            >
              {TYPE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </FilterDrawer>
        }
        density="compact"
        ariaLabel="Тикеты"
        renderCard={(ticket) => (
          <TicketList
            key={ticket.id}
            tickets={[ticket]}
            onSelect={(id) => router.push(`/support/tickets/${id}`)}
          />
        )}
        renderTable={() => (
          <TicketList
            tickets={tickets ?? []}
            onSelect={(id) => router.push(`/support/tickets/${id}`)}
          />
        )}
      />
    </div>
  )
}
