import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { waitlistApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { hapticTap, hapticSuccess } from '@/lib/haptics'
import { track } from '@/lib/analytics'
import { handleMutationError } from '@/lib/handle-mutation-error'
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

/**
 * #12 Инкр.3 — one-tap claim of an OFFERED waitlist slot. Books the client race-safely on the
 * backend; on a lost race / expired offer the backend returns a friendly RU message we surface.
 */
export function useClaimWaitlist() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => waitlistApi.claim(id).then((r) => r.data.data!),
    onSuccess: () => {
      hapticSuccess()
      toast.success('Готово! Слот забронирован за вами.')
      qc.invalidateQueries({ queryKey: [...WAITLIST_KEY] })
      qc.invalidateQueries({ queryKey: ['bookings'] })
      track('waitlist_claimed')
    },
    onError: (err) => {
      handleMutationError(err, 'Не удалось забронировать слот')
      // Refresh so the OFFERED state reflects reality (e.g. it expired / progressed).
      qc.invalidateQueries({ queryKey: [...WAITLIST_KEY] })
    },
  })
}
