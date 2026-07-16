import { isAxiosError } from 'axios'
import { toast } from 'sonner'
import { isApiError } from './api-error'

/**
 * Shared mutation error handler for standard CRUD operations.
 * Extracts backend error message from ApiResponse.error, falls back to generic text.
 * All error toasts are selectable and have a "Copy" action.
 */
export function handleMutationError(error: unknown, fallback = 'Произошла ошибка') {
  toast.error(extractMutationError(error, fallback))
}

function extractMutationError(err: unknown, fallback: string): string {
  // Envelope-guard path: business-rule failures arrive as `ApiError` (a plain
  // Error subclass), not `AxiosError`, when NEXT_PUBLIC_ENVELOPE_GUARD_ENABLED
  // is on. Handle it first so the backend message survives instead of degrading
  // to the generic fallback. `.message` is already PII-scrubbed by ApiError.
  if (isApiError(err)) {
    if (err.status === 429) return 'Слишком много попыток. Подождите минуту'
    return err.message || fallback
  }
  if (isAxiosError(err)) {
    if (err.response?.status === 429) return 'Слишком много попыток. Подождите минуту'
    const msg = err.response?.data?.error ?? err.response?.data?.message
    if (msg) return msg
    if (err.response) return `${fallback} (${err.response.status})`
    if (err.code === 'ERR_NETWORK') return `${fallback}: сервер недоступен`
  }
  return fallback
}
