'use client'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { devicesApi } from '@/lib/api'
import type { TrustedDevice } from '@/types/api'

export function useDevices() {
  return useQuery({
    queryKey: ['devices'],
    queryFn: async () => {
      const { data } = await devicesApi.list()
      return data.data ?? []
    },
  })
}

export function useRevokeDevice() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (deviceId: string) => {
      await devicesApi.revoke(deviceId)
    },
    onMutate: async (deviceId) => {
      await queryClient.cancelQueries({ queryKey: ['devices'] })
      const prev = queryClient.getQueryData<TrustedDevice[]>(['devices'])
      if (prev) {
        queryClient.setQueryData<TrustedDevice[]>(['devices'],
          prev.filter(d => d.id !== deviceId)
        )
      }
      return { prev }
    },
    onError: (_err, _vars, context) => {
      if (context?.prev) queryClient.setQueryData(['devices'], context.prev)
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['devices'] })
    },
  })
}
