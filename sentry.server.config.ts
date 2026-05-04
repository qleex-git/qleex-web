import * as Sentry from "@sentry/nextjs"
import { scrubSentryEvent } from "./src/lib/sentry-pii-scrubber"

// F7/F112: PII scrubbing is mandatory on the server runtime — server actions
// and API route handlers run with raw Authorization headers / refresh-token
// shapes / phone numbers in error contexts that would otherwise transit to
// Sentry. Production sample rate is env-tuned: 1.0 in dev/staging, 0.1 in
// prod via SENTRY_TRACES_SAMPLE_RATE so the per-trace PII surface stays
// proportional to traffic.
Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: !!process.env.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: process.env.SENTRY_TRACES_SAMPLE_RATE
    ? Number(process.env.SENTRY_TRACES_SAMPLE_RATE)
    : 1.0,
  beforeSend: scrubSentryEvent,
  beforeSendTransaction: scrubSentryEvent,
})
