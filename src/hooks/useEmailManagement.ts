import { useMutation } from '@tanstack/react-query'
import { emailApi } from '@/lib/api/email'
import { handleMutationError } from '@/lib/handle-mutation-error'

/**
 * React Query mutations for the email-management surface (PR-7). Thin
 * wrappers around `emailApi` that route errors through the standard
 * `handleMutationError` toast pipeline. Components that need fine-grained
 * error handling (e.g. surface field errors inside [EmailAddDialog])
 * pass `onError` overrides on the call site.
 *
 * Naming: matches the backend controller verbs so a grep for
 * `requestAddEmail` lands on both ends.
 */
export function useRequestAddEmail() {
  return useMutation({
    mutationFn: ({ email, turnstileToken }: { email: string; turnstileToken?: string | null }) =>
      emailApi.requestAdd(email, turnstileToken),
    onError: (e) => handleMutationError(e, 'Не удалось отправить код на email'),
  })
}

export function useVerifyAddEmail() {
  return useMutation({
    mutationFn: ({ email, code }: { email: string; code: string }) =>
      emailApi.verifyAdd(email, code),
    // Specific error toasts (OTP_MAX_ATTEMPTS, EMAIL_ALREADY_TAKEN) are
    // handled inside the dialog so the user sees inline copy on the OTP
    // field; this default toast covers transport/network failures only.
    onError: (e) => handleMutationError(e, 'Не удалось подтвердить email'),
  })
}

export function useRequestChangeEmail() {
  return useMutation({
    mutationFn: ({ newEmail, turnstileToken }: { newEmail: string; turnstileToken?: string | null }) =>
      emailApi.requestChange(newEmail, turnstileToken),
    onError: (e) => handleMutationError(e, 'Не удалось отправить код на новый email'),
  })
}

export function useConfirmChangeEmail() {
  return useMutation({
    mutationFn: ({ newEmail, code }: { newEmail: string; code: string }) =>
      emailApi.confirmChange(newEmail, code),
    onError: (e) => handleMutationError(e, 'Не удалось сменить email'),
  })
}
