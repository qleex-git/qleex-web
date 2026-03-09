import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ticketsApi } from '@/lib/api'
import { toast } from 'sonner'
import { UNREAD_KEY } from '@/hooks/useNotifications'
import type { TicketStatus } from '@/types/api'

const TICKETS_KEY = ['tickets'] as const

export function useTickets(params?: { status?: TicketStatus; page?: number; size?: number }) {
  return useQuery({
    queryKey: [...TICKETS_KEY, params],
    queryFn: () => ticketsApi.list(params).then((r) => r.data.data ?? []),
  })
}

export function useTicket(id: string | undefined) {
  return useQuery({
    queryKey: ['ticket', id],
    queryFn: () => ticketsApi.getById(id!).then((r) => r.data.data!),
    enabled: !!id,
  })
}

export function useCreateTicket() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ticketsApi.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: TICKETS_KEY })
      toast.success('Обращение отправлено')
    },
    onError: () => toast.error('Не удалось отправить обращение'),
  })
}

export function useAddReply() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ ticketId, message }: { ticketId: string; message: string }) =>
      ticketsApi.addReply(ticketId, message),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['ticket', vars.ticketId] })
      qc.invalidateQueries({ queryKey: TICKETS_KEY })
      qc.invalidateQueries({ queryKey: [...UNREAD_KEY] })
    },
    onError: () => toast.error('Не удалось отправить ответ'),
  })
}
