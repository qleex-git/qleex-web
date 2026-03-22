import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { toast } from 'sonner'

export function useTimeBlocks(from: string, to: string) {
  return useQuery({
    queryKey: ['master', 'time-blocks', from, to],
    queryFn: () => mastersApi.listTimeBlocks(from, to).then((r) => r.data.data ?? []),
    enabled: !!from && !!to,
  })
}

export function useCreateTimeBlock() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: { startsAt: string; endsAt: string; reason?: string }) =>
      mastersApi.createTimeBlock(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master', 'time-blocks'] })
      qc.invalidateQueries({ queryKey: ['master', 'slots'] })
      toast.success('Время заблокировано')
    },
    onError: () => toast.error('Ошибка блокировки'),
  })
}

export function useDeleteTimeBlock() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => mastersApi.deleteTimeBlock(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master', 'time-blocks'] })
      qc.invalidateQueries({ queryKey: ['master', 'slots'] })
      toast.success('Блокировка удалена')
    },
    onError: () => toast.error('Ошибка удаления'),
  })
}
