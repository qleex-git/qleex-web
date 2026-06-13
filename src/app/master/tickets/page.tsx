'use client'

import { useTickets } from '@/hooks/useTickets'
import { TicketList } from '@/components/shared/TicketList'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'

export default function MasterTicketsPage() {
  const router = useRouter()
  const { data: tickets, isLoading } = useTickets()
  const goCreate = () => router.push('/master/tickets/new')

  return (
    <div className="space-y-4">
      <PageHeader
        title="Мои обращения"
        actions={
          <Button data-testid="new-ticket-btn" size="sm" className="rounded-xl" onClick={goCreate}>
            <Plus size={14} className="mr-1.5" />
            Создать обращение
          </Button>
        }
      />

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-2xl" />)}
        </div>
      ) : (
        <TicketList
          tickets={tickets ?? []}
          onSelect={(id) => router.push(`/master/tickets/${id}`)}
          onCreate={goCreate}
        />
      )}
    </div>
  )
}
