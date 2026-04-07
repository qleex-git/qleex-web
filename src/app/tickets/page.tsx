'use client'

import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useTickets } from '@/hooks/useTickets'
import { TicketList } from '@/components/shared/TicketList'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useRouter } from 'next/navigation'
import { HelpCircle } from 'lucide-react'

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
          size="sm"
          className="rounded-xl"
          onClick={() => router.push('/tickets/new')}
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
          onSelect={(id) => router.push(`/tickets/${id}`)}
        />
      )}
    </div>
  )
}
