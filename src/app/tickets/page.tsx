'use client'

import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useTickets } from '@/hooks/useTickets'
import { TicketList } from '@/components/shared/TicketList'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useRouter } from 'next/navigation'


export default function TicketsPage() {
  const auth = useRequireAuth()
  const router = useRouter()
  const { data: tickets, isLoading } = useTickets()

  if (!auth) return null

  return (
    <div className="mx-auto max-w-lg px-5 pt-8 pb-8 sm:px-8 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Мои обращения</h1>
        <Button
          data-testid="new-ticket-btn"
          className="rounded-xl"
          onClick={() => router.push('/tickets/new')}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-1.5"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
          Создать обращение
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-2xl" />)}
        </div>
      ) : (
        <TicketList
          tickets={tickets ?? []}
          onSelect={(id) => router.push(`/tickets/${id}`)}
          onCreate={() => router.push('/tickets/new')}
        />
      )}
    </div>
  )
}
