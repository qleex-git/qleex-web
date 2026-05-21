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

  constructor(opts: { message?: string | null; errorCode?: string | null; status?: number | null }) {
    super(scrubPiiFromMessage(opts.message ?? 'API error'))
    this.name = 'ApiError'
    this.errorCode = opts.errorCode ?? undefined
    this.status = opts.status ?? undefined
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError
}
