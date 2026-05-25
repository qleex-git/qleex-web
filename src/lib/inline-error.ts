import axios from 'axios'

/**
 * Pull the human-readable message from a backend `ApiResponse.error` envelope
 * for inline field-level display next to the offending input. Returns null on
 * any unexpected shape — the `handleMutationError` toast inside the mutation
 * hook already covered the transport-level fallback.
 *
 * Strict `typeof === 'string'` guard so a malformed response with
 * `error: { code, message }` (object instead of string) doesn't render
 * "[object Object]" via String() coercion.
 *
 * Pure function, no React deps — safe to import from anywhere without
 * pulling in component trees. Replaces the duplicated copies that lived
 * in `EmailAddDialog`, `PhoneAddDialog`, and `/profile/security/page` —
 * see review item L in Stage 3.
 */
export function inlineErrorMessage(err: unknown): string | null {
  if (!axios.isAxiosError(err)) return null
  const raw = err.response?.data?.error
  return typeof raw === 'string' && raw.length > 0 ? raw : null
}
