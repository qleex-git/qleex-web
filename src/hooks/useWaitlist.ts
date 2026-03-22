import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { waitlistApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { hapticTap } from '@/lib/haptics'
import { track } from '@/lib/analytics'
import { toast } from 'sonner'
import type { AddToWaitlistRequest } from '@/types/api'

export const WAITLIST_KEY = ['waitlist'] as const

export function useWaitlist() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)

  return useQuery({
    queryKey: [...WAITLIST_KEY],
    queryFn: () => waitlistApi.list().then((r) => r.data.data ?? []),
    enabled: !!isAuthenticated,
    staleTime: 60_000,
  })
}

export function useAddToWaitlist() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (data: AddToWaitlistRequest) =>
      waitlistApi.add(data).then((r) => r.data.data!),
    onSuccess: () => {
      hapticTap()
      toast.success('Вы в очереди! Уведомим, когда появится слот.')
      qc.invalidateQueries({ queryKey: [...WAITLIST_KEY] })
      track('waitlist_joined')
    },
    onError: () => {
      toast.error('Не удалось встать в очередь')
    },
  })
}

export function useRemoveFromWaitlist() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => waitlistApi.remove(id),
    onSuccess: () => {
      hapticTap()
      toast('Вы покинули очередь')
      qc.invalidateQueries({ queryKey: [...WAITLIST_KEY] })
      track('waitlist_removed')
    },
    onError: () => {
      toast.error('Не удалось покинуть очередь')
    },
  })
}
