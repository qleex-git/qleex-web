import * as Sentry from "@sentry/nextjs"
import { scrubSentryEvent } from "./src/lib/sentry-pii-scrubber"

// F7/F112: middleware (edge runtime) sees raw request URLs and headers; same
// scrubber as the server runtime keeps PII out of Sentry events.
// Audit-2026-05-09 Phase 8 (VB6): production fallback 0.1; env override wins.
const defaultTracesSampleRate = process.env.NODE_ENV === "production" ? 0.1 : 1.0

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: !!process.env.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: process.env.SENTRY_TRACES_SAMPLE_RATE
    ? Number(process.env.SENTRY_TRACES_SAMPLE_RATE)
    : defaultTracesSampleRate,
  beforeSend: scrubSentryEvent,
  beforeSendTransaction: scrubSentryEvent,
})
