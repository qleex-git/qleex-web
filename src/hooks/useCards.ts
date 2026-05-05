'use client'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { cardsApi } from '@/lib/api'
import { showPaymentProcessingUi } from '@/lib/payment-visibility'
import type { SavedPaymentMethod } from '@/types/api'

export function useCards(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['cards'],
    queryFn: async () => {
      const { data } = await cardsApi.list()
      return data.data ?? []
    },
    // Defense-in-depth: middleware redirects /profile/cards in Offline Settlement
    // Mode, but a client-side navigation can briefly mount the page before the
    // redirect; gating the fetch here avoids a pointless GET that would 423/404.
    enabled: (options?.enabled ?? true) && showPaymentProcessingUi(),
    gcTime: 0, // sensitive data — don't cache
  })
}

export function useBindCard() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (deviceId?: string) => {
      const { data } = await cardsApi.bind(deviceId)
      return data.data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cards'] })
    },
  })
}

export function useBindingStatus(intentId: string | null) {
  return useQuery({
    queryKey: ['cards', 'binding', intentId],
    queryFn: async () => {
      if (!intentId) return null
      const { data } = await cardsApi.bindingStatus(intentId)
      return data.data ?? null
    },
    enabled: !!intentId,
    refetchInterval: (query) => {
      const status = query.state.data?.status
      if (status === 'COMPLETED' || status === 'EXPIRED' || status === 'FAILED') return false
      return 2000 // poll every 2s while PENDING
    },
  })
}

export function useSetDefaultCard() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (methodId: string) => {
      await cardsApi.setDefault(methodId)
    },
    onMutate: async (methodId) => {
      await queryClient.cancelQueries({ queryKey: ['cards'] })
      const prev = queryClient.getQueryData<SavedPaymentMethod[]>(['cards'])
      if (prev) {
        queryClient.setQueryData<SavedPaymentMethod[]>(['cards'],
          prev.map(c => ({ ...c, isDefault: c.id === methodId }))
        )
      }
      return { prev }
    },
    onError: (_err, _vars, context) => {
      if (context?.prev) queryClient.setQueryData(['cards'], context.prev)
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['cards'] })
    },
  })
}

export function useRemoveCard() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (methodId: string) => {
      await cardsApi.remove(methodId)
    },
    onMutate: async (methodId) => {
      await queryClient.cancelQueries({ queryKey: ['cards'] })
      const prev = queryClient.getQueryData<SavedPaymentMethod[]>(['cards'])
      if (prev) {
        queryClient.setQueryData<SavedPaymentMethod[]>(['cards'],
          prev.filter(c => c.id !== methodId)
        )
      }
      return { prev }
    },
    onError: (_err, _vars, context) => {
      if (context?.prev) queryClient.setQueryData(['cards'], context.prev)
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['cards'] })
    },
  })
}
