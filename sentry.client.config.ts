import * as Sentry from "@sentry/nextjs"
import { scrubSentryEvent } from "./src/lib/sentry-pii-scrubber"

// F7/F112: client-side replays already mask inputs and media via the Replay
// integration. Layer the same regex-based scrubber as server/edge for
// breadcrumbs and exception messages so console-logged phones / emails do not
// reach Sentry from the browser.
//
// Audit-2026-05-09 Phase 8 (VB6): tracesSampleRate falls back to 0.1 in
// production (the most likely build env where the explicit override was
// forgotten) and 1.0 elsewhere. Without the env-aware default, a build that
// didn't set NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE shipped 100% traces
// forever — NEXT_PUBLIC_* values are baked at build time, no runtime fix.
// Per-deploy override via the env var still wins.
const defaultTracesSampleRate = process.env.NODE_ENV === "production" ? 0.1 : 1.0

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: !!process.env.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE
    ? Number(process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE)
    : defaultTracesSampleRate,
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1.0,
  beforeSend: scrubSentryEvent,
  beforeSendTransaction: scrubSentryEvent,
  integrations: [
    Sentry.replayIntegration({
      maskAllInputs: true,
      blockAllMedia: true,
      // DaData address suggestions render as <li> children of an open dropdown —
      // `maskAllInputs` only covers <input> elements, not already-rendered
      // suggestion text. Mask both wrapper and individual rows so a session
      // replay does not leak the address a master typed before they finished
      // selecting it. Audit-2026-05-09 Phase 8.
      mask: [".qleex-dadata-suggestion", ".qleex-dadata-suggestions"],
    }),
  ],
})
