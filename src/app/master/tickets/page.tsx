'use client'

import { useTickets } from '@/hooks/useTickets'
import { TicketList } from '@/components/shared/TicketList'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useRouter } from 'next/navigation'
import { HelpCircle } from 'lucide-react'

export default function MasterTicketsPage() {
  const router = useRouter()
  const { data: tickets, isLoading } = useTickets()

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Мои обращения</h1>
        <Button
          data-testid="new-ticket-btn"
          size="sm"
          className="rounded-xl"
          onClick={() => router.push('/master/tickets/new')}
        >
          <HelpCircle size={14} className="mr-1.5" />
          Нужна помощь?
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-2xl" />)}
        </div>
      ) : (
        <TicketList
          tickets={tickets ?? []}
          onSelect={(id) => router.push(`/master/tickets/${id}`)}
        />
      )}
    </div>
  )
}
