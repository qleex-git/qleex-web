'use client'

import { useTicket, useAddReply } from '@/hooks/useTickets'
import { TicketDetail } from '@/components/shared/TicketDetail'
import { Skeleton } from '@/components/ui/skeleton'
import { useParams } from 'next/navigation'

export default function MasterTicketDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data: detail, isLoading } = useTicket(id)
  const addReply = useAddReply()

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    )
  }

  if (!detail) return null

  return (
    <div className="h-[calc(100dvh-8rem)]">
      <TicketDetail
        detail={detail}
        onReply={(message) => addReply.mutateAsync({ ticketId: id, message })}
        isReplying={addReply.isPending}
      />
    </div>
  )
}
