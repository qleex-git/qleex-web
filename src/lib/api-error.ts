// F10 — Typed error for the `{success:false}` envelope shape returned by
// the backend ApiResponse wrapper. Thrown by the axios interceptor when
// the envelope guard is enabled (NEXT_PUBLIC_ENVELOPE_GUARD_ENABLED=true).
//
// Callers handle it the same way they currently handle network errors —
// `try/catch` or React Query's `isError` — but get a stable type with
// `errorCode` exposed at the top level instead of dredging
// `err.response?.data?.errorCode` out of the AxiosError shape.
//
// PII safety: `.message` is taken straight from the backend envelope's
// `message` field; the backend SHOULD scrub PII before responding, but
// the helper `scrubPiiFromMessage` here adds a frontend belt-and-braces
// pass for known PII shapes (email, phone) — same regexes as the
// backend's `redactPiiPatterns` (audit L6).

const EMAIL_PATTERN = /\b[\w._%+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g
// Phone shape — match starts at the first digit (or +) and consumes
// separator runs only BETWEEN digits, not before the first digit.
// Total 10-15 digits. Avoids gobbling the leading space when the phone
// is preceded by one (e.g. "Code sent to 89161234567" should redact
// only the digits, keeping the space before).
const PHONE_PATTERN = /\+?\d(?:[\s().-]*\d){9,14}/g

export function scrubPiiFromMessage(message: string | undefined | null): string {
  if (!message) return ''
  return message
    .replace(EMAIL_PATTERN, '[email]')
    .replace(PHONE_PATTERN, '[phone]')
}

export class ApiError extends Error {
  readonly errorCode: string | undefined
  readonly status: number | undefined
  // `details` mirrors the backend `ApiResponse.details: Map<String, Any>?`
  // surface. Specific call-sites (booking flow's EMAIL_REQUIRED_FOR_BOOKING
  // `details.reason`, slug-conflict's `details.suggestedSlug`) read
  // their per-error-code nested keys; everything else ignores it.
  // Typed as `Record<string, unknown>` so each caller narrows at the read.
  readonly details: Record<string, unknown> | undefined

  constructor(opts: {
    message?: string | null
    errorCode?: string | null
    status?: number | null
    details?: Record<string, unknown> | null
  }) {
    super(scrubPiiFromMessage(opts.message ?? 'API error'))
    this.name = 'ApiError'
    this.errorCode = opts.errorCode ?? undefined
    this.status = opts.status ?? undefined
    this.details = opts.details ?? undefined
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError
}

/**
 * Extract a backend errorCode from any error source, regardless of whether
 * the envelope guard is on or off.
 *
 * - Envelope guard ON: success-interceptor throws ApiError with errorCode.
 * - Envelope guard OFF / network errors: AxiosError carries the code in
 *   `err.response.data.errorCode`.
 * - Anything else: undefined.
 *
 * Use this in catch blocks that need to switch on errorCode to keep the
 * same call-site behavior under both flag states. Once the flag is
 * permanently on and ApiError is the only path, the AxiosError branch
 * can be removed.
 */
export function extractErrorCode(err: unknown): string | undefined {
  if (err instanceof ApiError) return err.errorCode
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const response = (err as { response?: { data?: { errorCode?: unknown } } }).response
    const code = response?.data?.errorCode
    if (typeof code === 'string') return code
  }
  return undefined
}

/**
 * Sibling of [extractErrorCode] for the nested-details surface. Same
 * dual-source resolution: ApiError when envelope guard is on, AxiosError
 * `err.response.data.details` when off.
 *
 * Returns `undefined` if neither shape is present or the field isn't an
 * object. Callers narrow individual keys with their own type guards.
 */
export function extractErrorDetails(err: unknown): Record<string, unknown> | undefined {
  if (err instanceof ApiError) return err.details
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const response = (err as { response?: { data?: { details?: unknown } } }).response
    const details = response?.data?.details
    if (details && typeof details === 'object' && !Array.isArray(details)) {
      return details as Record<string, unknown>
    }
  }
  return undefined
}

/**
 * Sibling of [extractErrorCode] for HTTP status. Same dual-source
 * resolution: ApiError carries the status from the originating response,
 * AxiosError carries it on `err.response.status`. Returns undefined for
 * non-HTTP throwables.
 */
export function extractErrorStatus(err: unknown): number | undefined {
  if (err instanceof ApiError) return err.status
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const status = (err as { response?: { status?: unknown } }).response?.status
    if (typeof status === 'number') return status
  }
  return undefined
}
