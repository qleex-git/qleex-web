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

/**
 * @param options.toastOnSuccess pass `false` when the CALLER already owns the
 * feedback — the section defers the delete behind a 5s undo toast, and a second
 * «Перерыв удалён» firing when the timer finally commits would announce the same
 * removal twice, the second time with no way back.
 */
export function useDeleteRecurringBreak(options?: { toastOnSuccess?: boolean }) {
  const qc = useQueryClient()
  const toastOnSuccess = options?.toastOnSuccess ?? true
  return useMutation({
    mutationFn: (id: string) => mastersApi.deleteRecurringBreak(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master', 'recurring-breaks'] })
      qc.invalidateQueries({ queryKey: ['master', 'slots'] })
      if (toastOnSuccess) toast.success('Перерыв удалён')
    },
    onError: (err) => handleMutationError(err, 'Не удалось удалить перерыв'),
  })
}
