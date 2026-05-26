import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { phoneApi, type PendingPhoneChange } from '@/lib/api/phone'
import { handleMutationError } from '@/lib/handle-mutation-error'

export const PENDING_PHONE_CHANGE_KEY = ['phone-pending-change'] as const

/**
 * React Query mutations for the phone-management surface (Stage 3 of plan
 * snazzy-swinging-river.md). Thin wrappers around `phoneApi` that route
 * errors through the standard `handleMutationError` toast pipeline. Dialog-
 * level components that need inline field errors (OTP_MAX_ATTEMPTS,
 * PHONE_ALREADY_TAKEN) pass `onError` overrides on the call site.
 *
 * Naming matches the backend controller verbs so a grep for
 * `requestAddPhone` lands on both ends.
 */
export function useRequestAddPhone() {
  return useMutation({
    mutationFn: ({ phone }: { phone: string }) => phoneApi.requestAdd(phone),
    onError: (e) => handleMutationError(e, 'Не удалось отправить код на номер'),
  })
}

export function useVerifyAddPhone() {
  return useMutation({
    mutationFn: ({ phone, code }: { phone: string; code: string }) =>
      phoneApi.verifyAdd(phone, code),
    onError: (e) => handleMutationError(e, 'Не удалось подтвердить номер'),
  })
}

export function useRequestChangePhone() {
  return useMutation({
    mutationFn: ({ newPhone }: { newPhone: string }) => phoneApi.requestChange(newPhone),
    onError: (e) => handleMutationError(e, 'Не удалось отправить код на новый номер'),
  })
}

export function useConfirmChangePhone() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ newPhone, code }: { newPhone: string; code: string }) =>
      phoneApi.confirmChange(newPhone, code),
    onSuccess: () => {
      // The swap just happened — invalidate so the pending-change banner
      // appears on the next refetch (within ~1 RTT).
      qc.invalidateQueries({ queryKey: PENDING_PHONE_CHANGE_KEY })
    },
    onError: (e) => handleMutationError(e, 'Не удалось сменить номер'),
  })
}

/**
 * Stage-3-tail: surfaces the active pending phone change (24h revert
 * window) for the security-page banner. Returns `data: null` when no
 * active change. Authenticated; cheap server lookup; safe to enable
 * with `refetchOnWindowFocus` so a user returning to the tab sees the
 * window's countdown progressing.
 *
 * The hook is gated on `enabled` so pages that don't need it (most of
 * the app) don't issue the query on every render.
 */
export function usePendingPhoneChange(enabled: boolean = true) {
  return useQuery({
    queryKey: PENDING_PHONE_CHANGE_KEY,
    queryFn: async (): Promise<PendingPhoneChange | null> => {
      // `res.data.data` is already typed `PendingPhoneChange | null` via the
      // `ApiResponse<…>` generic on phoneApi.getPending(); narrow once via
      // the explicit return type so callers see a real nullable type
      // instead of an unchecked cast.
      const res = await phoneApi.getPending()
      return res.data.data ?? null
    },
    enabled,
  })
}

export function useCancelPhoneChange() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => phoneApi.changeCancel(),
    onSuccess: () => {
      // The pending lookup MUST refetch — banner uses it. The auth-store
      // phone field is driven by `refreshUser()` (imperative whoami →
      // Zustand) wherever it's invoked at the call site, not by a React
      // Query subscription, so there's no `['me']` query to invalidate.
      qc.invalidateQueries({ queryKey: PENDING_PHONE_CHANGE_KEY })
    },
    onError: (e) => handleMutationError(e, 'Не удалось отменить смену'),
  })
}
