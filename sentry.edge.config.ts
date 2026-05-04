import * as Sentry from "@sentry/nextjs"
import { scrubSentryEvent } from "./src/lib/sentry-pii-scrubber"

// F7/F112: middleware (edge runtime) sees raw request URLs and headers; same
// scrubber as the server runtime keeps PII out of Sentry events.
Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: !!process.env.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: process.env.SENTRY_TRACES_SAMPLE_RATE
    ? Number(process.env.SENTRY_TRACES_SAMPLE_RATE)
    : 1.0,
  beforeSend: scrubSentryEvent,
  beforeSendTransaction: scrubSentryEvent,
})
