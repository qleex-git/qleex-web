'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supportApi } from '@/lib/admin-api'
import { TicketDetail } from '@/components/shared/TicketDetail'
import { Button } from '@/components/ui/button'
// Skeleton replaced with motion-shimmer
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

export default function SupportTicketDetailPage() {
  const { id } = useParams<{ id: string }>()
  const qc = useQueryClient()

  const { data: detail, isLoading } = useQuery({
    queryKey: ['support', 'ticket', id],
    queryFn: () => supportApi.getTicket(id).then((r) => r.data.data!),
    enabled: !!id,
  })

  const reply = useMutation({
    mutationFn: ({ message, isInternal }: { message: string; isInternal: boolean }) =>
      supportApi.replyToTicket(id, message, isInternal),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['support', 'ticket', id] })
      qc.invalidateQueries({ queryKey: ['support', 'tickets'] })
    },
    onError: () => toast.error('Не удалось отправить ответ'),
  })

  const changeStatus = useMutation({
    mutationFn: (status: string) => supportApi.changeTicketStatus(id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['support', 'ticket', id] })
      qc.invalidateQueries({ queryKey: ['support', 'tickets'] })
      toast.success('Статус изменён')
    },
    onError: () => toast.error('Не удалось изменить статус'),
  })

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 motion-shimmer" />
        <div className="h-40 w-full rounded-2xl motion-shimmer" />
      </div>
    )
  }

  if (!detail) return null

  return (
    <div className="space-y-4">
      {/* Quick status buttons */}
      <div className="flex gap-2">
        {detail.ticket.status !== 'IN_PROGRESS' && detail.ticket.status !== 'CLOSED' && (
          <Button
            data-testid="status-in-progress"
            size="sm"
            variant="outline"
            className="rounded-xl"
            onClick={() => changeStatus.mutate('IN_PROGRESS')}
            disabled={changeStatus.isPending}
          >
            В работу
          </Button>
        )}
        {detail.ticket.status !== 'RESOLVED' && detail.ticket.status !== 'CLOSED' && (
          <Button
            data-testid="status-resolved"
            size="sm"
            variant="outline"
            className="rounded-xl text-state-success border-state-success/30"
            onClick={() => changeStatus.mutate('RESOLVED')}
            disabled={changeStatus.isPending}
          >
            Решён
          </Button>
        )}
        {detail.ticket.status !== 'CLOSED' && (
          <Button
            data-testid="status-closed"
            size="sm"
            variant="outline"
            className="rounded-xl text-text-muted"
            onClick={() => changeStatus.mutate('CLOSED')}
            disabled={changeStatus.isPending}
          >
            Закрыть
          </Button>
        )}
      </div>

      <div className="h-[calc(100dvh-12rem)]">
        <TicketDetail
          detail={detail}
          onReply={(message, isInternal) => reply.mutateAsync({ message, isInternal })}
          isReplying={reply.isPending}
          isStaff
        />
      </div>
    </div>
  )
}
