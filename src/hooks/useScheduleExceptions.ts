import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import type { CreateScheduleExceptionRequest } from '@/types/api'

export function useScheduleExceptions() {
  return useQuery({
    queryKey: ['master', 'schedule-exceptions'],
    queryFn: () => mastersApi.getScheduleExceptions().then((r) => r.data.data ?? []),
  })
}

export function useUpsertScheduleException() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: CreateScheduleExceptionRequest) =>
      mastersApi.addScheduleException(data).then((r) => r.data.data!),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master', 'schedule-exceptions'] })
      qc.invalidateQueries({ queryKey: ['master', 'me'] })
    },
  })
}

export function useDeleteScheduleException() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => mastersApi.deleteScheduleException(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master', 'schedule-exceptions'] })
      qc.invalidateQueries({ queryKey: ['master', 'me'] })
    },
  })
}
