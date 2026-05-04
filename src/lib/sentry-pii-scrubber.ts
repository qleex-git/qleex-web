// F7/F112 — Sentry PII scrubber for the Next.js server + edge runtimes.
//
// Mirrors the backend `LogPiiMasker` redaction set:
//  - RU phone numbers (canonical, separated, with/without `+`)
//  - email local-part (preserve domain for triage)
//  - drops Authorization / Cookie / X-Turnstile-Token request headers
//
// Sentry SDK 10 ships `send-default-pii: false` as default, but exception
// messages, breadcrumbs, transaction names, and `error.message` interpolations
// still carry whatever the calling code embedded. Run every event through this
// before transport so PII never leaves the Node process.

// Generic over Sentry's split ErrorEvent / TransactionEvent type tree (SDK 10).
// The scrubber only mutates fields shared by both shapes so it slots into
// either `beforeSend` or `beforeSendTransaction` without unsafe casts.
type ScrubbableEvent = {
  message?: string
  exception?: { values?: Array<{ value?: string }> }
  breadcrumbs?: Array<{ message?: string; data?: Record<string, unknown> }>
  request?: {
    headers?: Record<string, string> | unknown
    query_string?: string | unknown
  }
}

const PHONE_RU =
  /(?:\+7|\b8|\b7)[\s\-()]*\d[\s\-()]*\d[\s\-()]*\d[\s\-()]*\d[\s\-()]*\d[\s\-()]*\d[\s\-()]*\d[\s\-()]*\d[\s\-()]*\d[\s\-()]*\d\b/g

// Bounded length groups — defense against backtracking on adversarial input.
const EMAIL = /\b([A-Za-z0-9._%+\-]{1,64})@([A-Za-z0-9.\-]{1,253}\.[A-Za-z]{2,24})\b/g

const DROPPED_HEADERS = new Set([
  'authorization',
  'cookie',
  'set-cookie',
  'x-turnstile-token',
])

export function maskPii(input: string | undefined | null): string | undefined {
  if (input == null) return undefined
  if (input.length === 0) return input
  let s = input.replace(PHONE_RU, '+7***')
  if (s.includes('@')) {
    s = s.replace(EMAIL, (_, local: string, domain: string) => {
      const masked = local.length <= 2 ? '***' : `${local[0]}***`
      return `${masked}@${domain}`
    })
  }
  return s
}

export function scrubSentryEvent<E extends ScrubbableEvent>(event: E): E {
  try {
    if (event.message) event.message = maskPii(event.message) ?? event.message

    if (event.exception?.values) {
      for (const exc of event.exception.values) {
        if (exc.value) exc.value = maskPii(exc.value) ?? exc.value
      }
    }

    if (event.breadcrumbs) {
      for (const crumb of event.breadcrumbs) {
        if (crumb.message) crumb.message = maskPii(crumb.message) ?? crumb.message
        if (crumb.data && typeof crumb.data.url === 'string') {
          crumb.data.url = maskPii(crumb.data.url)
        }
      }
    }

    if (event.request) {
      const headers = event.request.headers
      if (headers && typeof headers === 'object') {
        const filtered: Record<string, string> = {}
        for (const [k, v] of Object.entries(headers as Record<string, string>)) {
          if (!DROPPED_HEADERS.has(k.toLowerCase())) filtered[k] = v
        }
        event.request.headers = filtered
      }
      if (typeof event.request.query_string === 'string') {
        event.request.query_string = maskPii(event.request.query_string) ?? event.request.query_string
      }
    }

    return event
  } catch {
    // Never let redaction silently swallow events. A parse failure forwards
    // the original event unmodified so the error itself is not lost — Sentry
    // SDK's default-PII guard is the secondary safety net.
    return event
  }
}
