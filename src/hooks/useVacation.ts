import { useMutation, useQueryClient } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import type { SetVacationRequest } from '@/types/api'

export function useSetVacation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: SetVacationRequest) =>
      mastersApi.setVacation(data).then((r) => r.data.data!),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master', 'me'] })
      qc.invalidateQueries({ queryKey: ['master', 'schedule-exceptions'] })
    },
  })
}
