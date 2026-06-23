import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { taxApi, type UpdateTaxSettings } from '@/lib/api'
import { toast } from 'sonner'
import { handleMutationError } from '@/lib/handle-mutation-error'

/** Tier 2 #6 «Налоговая копилка». Gated by NEXT_PUBLIC_TAX_ENABLED (FE) + app.tax.enabled (BE 404). */

const RESERVE_KEY = ['master', 'tax', 'reserve'] as const

export function useTaxReserve(enabled = true) {
  return useQuery({
    queryKey: RESERVE_KEY,
    queryFn: () => taxApi.getReserve().then((r) => r.data.data),
    staleTime: 5 * 60 * 1000, // the estimate moves slowly; avoid refetch-on-focus noise
    enabled,
  })
}

export function useUpdateTaxSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: UpdateTaxSettings) => taxApi.updateSettings(data).then((r) => r.data.data),
    onSuccess: (reserve) => {
      // The settings PUT returns the recomputed reserve — seed the cache so the card updates instantly.
      qc.setQueryData(RESERVE_KEY, reserve)
      toast.success('Сохранено')
    },
    onError: (err) => handleMutationError(err),
  })
}
