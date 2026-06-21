'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { retentionApi } from '@/lib/api/misc'
import { toast } from 'sonner'

export const retentionKeys = {
  summary: (days: number) => ['retention', 'summary', days] as const,
}

/** Recovered ₽ + counts + how many at-risk clients are ready to remind. */
export function useRetentionSummary(days = 30, enabled = true) {
  return useQuery({
    queryKey: retentionKeys.summary(days),
    queryFn: async () => (await retentionApi.summary(days)).data.data ?? null,
    enabled,
    staleTime: 60_000,
  })
}

/** One-tap manual win-back to all currently-eligible at-risk clients. */
export function useRemindAll() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const res = await retentionApi.remind()
      return res.data.data
    },
    onSuccess: (result) => {
      if (result && result.sent > 0) toast.success(`Напоминания отправлены: ${result.sent}`)
      else toast.info('Сейчас некому напоминать — все недавно записаны или уже напомнили')
      // Refresh the summary (sent/at-risk counts change) and the client lists.
      qc.invalidateQueries({ queryKey: ['retention'] })
      qc.invalidateQueries({ queryKey: ['crm', 'clients'] })
    },
    onError: () => toast.error('Не удалось отправить напоминания'),
  })
}
