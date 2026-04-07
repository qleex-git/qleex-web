import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { payoutsApi } from '@/lib/api'
import { toast } from 'sonner'
import type { UpdatePayoutSettings } from '@/types/api'

export const PAYOUTS_KEY = ['payouts'] as const
export const PAYOUT_SUMMARY_KEY = ['payouts', 'summary'] as const
export const PAYOUT_SETTINGS_KEY = ['payouts', 'settings'] as const

export function usePayouts(page = 0) {
  return useQuery({
    queryKey: [...PAYOUTS_KEY, page],
    queryFn: () => payoutsApi.getPayouts(page).then(r => r.data.data),
  })
}

export function usePayoutSummary() {
  return useQuery({
    queryKey: PAYOUT_SUMMARY_KEY,
    queryFn: () => payoutsApi.getSummary().then(r => r.data.data),
  })
}

export function usePayoutSettings() {
  return useQuery({
    queryKey: PAYOUT_SETTINGS_KEY,
    queryFn: () => payoutsApi.getSettings().then(r => r.data.data),
    staleTime: 0,
    gcTime: 0, // sensitive data — don't cache
  })
}

export function useUpdatePayoutSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (data: UpdatePayoutSettings) => {
      // Validate first
      await payoutsApi.validateSettings(data)
      // Then save
      return payoutsApi.updateSettings(data)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: PAYOUT_SETTINGS_KEY })
      qc.invalidateQueries({ queryKey: PAYOUT_SUMMARY_KEY })
      toast.success('Реквизиты сохранены')
    },
    onError: () => {
      toast.error('Не удалось сохранить реквизиты')
    },
  })
}
