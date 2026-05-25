import { useMutation } from '@tanstack/react-query'
import { phoneApi } from '@/lib/api/phone'
import { handleMutationError } from '@/lib/handle-mutation-error'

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
  return useMutation({
    mutationFn: ({ newPhone, code }: { newPhone: string; code: string }) =>
      phoneApi.confirmChange(newPhone, code),
    onError: (e) => handleMutationError(e, 'Не удалось сменить номер'),
  })
}
