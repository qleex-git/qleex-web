import { useQuery, useMutation } from '@tanstack/react-query'
import { promoCodesApi } from '@/lib/api'
import type { PaymentMode } from '@/types/api'

export const PROMO_CODES_KEY = ['promo-codes'] as const

export function useValidatePromo() {
  return useMutation({
    mutationFn: async (data: {
      code: string
      serviceId: string
      masterId: string
      paymentMode: PaymentMode
    }) => {
      const res = await promoCodesApi.validate(data)
      return res.data.data!
    },
  })
}

export function useBestPromo(
  serviceId: string,
  masterId: string,
  paymentMode: PaymentMode,
) {
  return useQuery({
    queryKey: [...PROMO_CODES_KEY, 'best', serviceId, masterId, paymentMode] as const,
    queryFn: async () => {
      const res = await promoCodesApi.best(serviceId, masterId, paymentMode)
      return res.data.data ?? null
    },
    enabled: paymentMode === 'FULL_CARD' && !!serviceId && !!masterId,
    staleTime: 30_000,
  })
}

export function useMyPromoCodes() {
  return useQuery({
    queryKey: [...PROMO_CODES_KEY, 'mine'] as const,
    queryFn: async () => {
      const res = await promoCodesApi.mine()
      return res.data.data ?? []
    },
  })
}
