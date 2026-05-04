import * as Sentry from "@sentry/nextjs"
import { scrubSentryEvent } from "./src/lib/sentry-pii-scrubber"

// F7/F112: client-side replays already mask inputs and media via the Replay
// integration. Layer the same regex-based scrubber as server/edge for
// breadcrumbs and exception messages so console-logged phones / emails do not
// reach Sentry from the browser.
Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: !!process.env.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE
    ? Number(process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE)
    : 1.0,
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1.0,
  beforeSend: scrubSentryEvent,
  beforeSendTransaction: scrubSentryEvent,
  integrations: [Sentry.replayIntegration({ maskAllInputs: true, blockAllMedia: true })],
})
