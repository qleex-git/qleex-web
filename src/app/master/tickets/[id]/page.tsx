'use client'

import { useTicket, useAddReply } from '@/hooks/useTickets'
import { TicketDetail } from '@/components/shared/TicketDetail'
import { Skeleton } from '@/components/ui/skeleton'
import { useParams, useRouter } from 'next/navigation'

export default function MasterTicketDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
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

  if (!detail) {
    return (
      <div className="py-16 text-center">
        <p className="text-[15px] font-medium text-foreground">Обращение не найдено</p>
        <p className="mt-1 text-[13px] text-muted-foreground">Возможно, оно было удалено или ссылка устарела.</p>
        <button onClick={() => router.back()} className="mt-4 text-[13px] font-medium text-primary hover:underline">← Назад</button>
      </div>
    )
  }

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
