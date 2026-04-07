import { isAxiosError } from 'axios'
import { toast } from 'sonner'

/**
 * Shared mutation error handler for standard CRUD operations.
 * Extracts backend error message from ApiResponse.error, falls back to generic text.
 * All error toasts are selectable and have a "Copy" action.
 */
export function handleMutationError(error: unknown, fallback = 'Произошла ошибка') {
  toast.error(extractMutationError(error, fallback))
}

function extractMutationError(err: unknown, fallback: string): string {
  if (isAxiosError(err)) {
    if (err.response?.status === 429) return 'Слишком много попыток. Подождите минуту'
    const msg = err.response?.data?.error ?? err.response?.data?.message
    if (msg) return msg
    if (err.response) return `${fallback} (${err.response.status})`
    if (err.code === 'ERR_NETWORK') return `${fallback}: сервер недоступен`
  }
  return fallback
}
