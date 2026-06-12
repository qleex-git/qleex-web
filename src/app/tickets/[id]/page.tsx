'use client'

import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useTicket, useAddReply } from '@/hooks/useTickets'
import { TicketDetail } from '@/components/shared/TicketDetail'
import { TicketRatingPrompt } from '@/components/shared/TicketRatingPrompt'
import { Skeleton } from '@/components/ui/skeleton'
import { useParams } from 'next/navigation'

export default function TicketDetailPage() {
  const auth = useRequireAuth()
  const { id } = useParams<{ id: string }>()
  const { data: detail, isLoading } = useTicket(id)
  const addReply = useAddReply()

  if (!auth) return null

  if (isLoading) {
    return (
      <div className="mx-auto max-w-lg px-5 pt-8 sm:px-8 space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    )
  }

  if (!detail) return null

  return (
    <div className="mx-auto max-w-lg px-5 pt-8 sm:px-8 space-y-4">
      {(detail.ticket.status === 'RESOLVED' || detail.ticket.status === 'CLOSED') && (
        <TicketRatingPrompt ticketId={id} />
      )}
      <TicketDetail
        detail={detail}
        onReply={(message) => addReply.mutateAsync({ ticketId: id, message })}
        isReplying={addReply.isPending}
      />
    </div>
  )
}
