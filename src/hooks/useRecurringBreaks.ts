import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { isRecurringBreaksEnabled } from '@/lib/features'
import { handleMutationError } from '@/lib/handle-mutation-error'
import { toast } from 'sonner'
import type { CreateRecurringBreakRequest } from '@/types/api'

export function useRecurringBreaks() {
  return useQuery({
    queryKey: ['master', 'recurring-breaks'],
    queryFn: () => mastersApi.listRecurringBreaks().then((r) => r.data.data ?? []),
    // Self-gate on the flag so the section never calls the (404-when-off) endpoint.
    enabled: isRecurringBreaksEnabled(),
  })
}

export function useCreateRecurringBreak() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: CreateRecurringBreakRequest) => mastersApi.createRecurringBreak(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master', 'recurring-breaks'] })
      qc.invalidateQueries({ queryKey: ['master', 'slots'] })
      toast.success('Перерыв добавлен')
    },
    // Surface the server message (e.g. cap reached / end-before-start) rather than a generic toast.
    onError: (err) => handleMutationError(err, 'Не удалось добавить перерыв'),
  })
}

export function useDeleteRecurringBreak() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => mastersApi.deleteRecurringBreak(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master', 'recurring-breaks'] })
      qc.invalidateQueries({ queryKey: ['master', 'slots'] })
      toast.success('Перерыв удалён')
    },
    onError: (err) => handleMutationError(err, 'Не удалось удалить перерыв'),
  })
}
