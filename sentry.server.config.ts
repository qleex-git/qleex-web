import * as Sentry from "@sentry/nextjs"
import { scrubSentryEvent } from "./src/lib/sentry-pii-scrubber"

// F7/F112: PII scrubbing is mandatory on the server runtime — server actions
// and API route handlers run with raw Authorization headers / refresh-token
// shapes / phone numbers in error contexts that would otherwise transit to
// Sentry. Production sample rate is env-tuned: 1.0 in dev/staging, 0.1 in
// prod via SENTRY_TRACES_SAMPLE_RATE so the per-trace PII surface stays
// proportional to traffic.
//
// Audit-2026-05-09 Phase 8 (VB6): if SENTRY_TRACES_SAMPLE_RATE is unset, the
// default falls back to 0.1 in production rather than 1.0 — a build that
// forgot the env var no longer ships 100 % traces. Explicit override still wins.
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
