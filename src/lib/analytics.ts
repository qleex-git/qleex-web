import { api } from './axios'
import { getCurrentHostContext } from './urls'
import { useAuthStore } from '@/stores/auth'
import { useConsentStore } from '@/stores/consent'
import { MARKETING_SINKS } from './marketing-sinks'

interface TrackEvent {
  eventName: string
  sessionId: string | null
  properties?: Record<string, unknown>
  pageUrl: string
  referrer: string
  deviceType: string
  platform: string
  timestamp: number
  event_version: number
}

const FLUSH_INTERVAL = 5000
const FLUSH_SIZE = 10
const SESSION_KEY = 'qleex_session_id'
const CONVERSION_EVENTS = ['auth_success', 'booking_confirmed', 'booking_success']

const queue: TrackEvent[] = []
let timer: ReturnType<typeof setInterval> | null = null

function getSessionId(): string {
  if (typeof window === 'undefined') return ''
  let id = sessionStorage.getItem(SESSION_KEY)
  if (!id) {
    id = crypto.randomUUID()
    sessionStorage.setItem(SESSION_KEY, id)
  }
  return id
}

function getDeviceType(): string {
  if (typeof window === 'undefined') return 'unknown'
  const w = window.innerWidth
  if (w < 768) return 'mobile'
  if (w < 1024) return 'tablet'
  return 'desktop'
}

function getPlatform(): string {
  if (typeof window === 'undefined') return 'web'
  try {
    // @ts-expect-error Telegram WebApp global
    if (window.Telegram?.WebApp?.initData) return 'telegram'
  } catch { /* noop */ }
  return 'web'
}

function isLoggedIn(): boolean {
  return useAuthStore.getState().isAuthenticated
}

function extractOrigin(url: string): string {
  try {
    const u = new URL(url)
    return `${u.protocol}//${u.host}`
  } catch {
    return ''
  }
}

async function flush() {
  if (queue.length === 0) return
  // Pause flush during consent sync to avoid sending events with stale consent state
  if (useConsentStore.getState().syncing) return

  const batch = queue.splice(0, 50)

  const endpoint = isLoggedIn() ? '/app/events' : '/public/events'

  try {
    await api.post(endpoint, { events: batch })
  } catch {
    // silently fail — analytics should not break the app
  }
}

const PII_PATTERNS = ['email', 'phone', 'token', 'password', 'otp', 'secret', 'authorization', 'access_key', 'refresh', 'name', 'address']

function warnPii(properties: Record<string, unknown> | undefined): void {
  if (!properties || process.env.NODE_ENV === 'production') return
  for (const key of Object.keys(properties)) {
    const lower = key.toLowerCase()
    if (lower === 'host_context' || lower === 'path') continue
    const match = PII_PATTERNS.find(p => lower.includes(p))
    if (match) {
      console.warn(`[analytics] Possible PII: key "${key}" matches pattern "${match}". Remove before production.`)
    }
  }
}

/**
 * Event emission gate. Consent-gated:
 * - analytics !== GRANTED → drop
 * - REDUCED mode → strip sessionId, pageUrl query, referrer to origin
 * - Marketing conversion forwarding → only when marketing === GRANTED
 */
export function track(eventName: string, properties?: Record<string, unknown>) {
  if (typeof window === 'undefined') return

  const consent = useConsentStore.getState()
  // INTENTIONAL (audit 08 MEDIUM, documented-not-changed): this gate drops
  // every event when analytics consent isn't GRANTED. On staff hosts
  // (master/admin/support) the ConsentProvider isn't mounted, so consent stays
  // UNDECIDED and operational SLIs (auth_bootstrap, auth_session_terminated,
  // api_error) never emit from a staff session. This is a design decision —
  // staff telemetry routing is deferred, not a bug to silently "fix" here by
  // relaxing the consent gate. Revisit if staff-surface SLIs become required.
  if (consent.analytics !== 'GRANTED') return

  warnPii(properties)

  const isReduced = consent.analyticsMode === 'REDUCED'

  const event: TrackEvent = {
    eventName,
    sessionId: isReduced ? null : getSessionId(),
    properties: { host_context: getCurrentHostContext(), ...properties },
    pageUrl: isReduced
      ? window.location.pathname
      : window.location.pathname + window.location.search,
    referrer: isReduced ? extractOrigin(document.referrer) : document.referrer,
    deviceType: getDeviceType(),
    platform: getPlatform(),
    timestamp: Date.now(),
    event_version: 1,
  }

  queue.push(event)

  // Marketing conversion forwarding — separate from analytics consent
  if (consent.marketing === 'GRANTED' && CONVERSION_EVENTS.includes(eventName)) {
    MARKETING_SINKS.forEach((sink) => sink.trackConversion(eventName, properties ?? {}))
  }

  if (queue.length >= FLUSH_SIZE) {
    flush()
  }
}

export function initAnalytics() {
  if (typeof window === 'undefined') return

  // F123: idempotency guard — duplicate `initAnalytics()` calls (dev hot
  // reload, Next.js module re-eval) would otherwise stack listeners.
  if (timer) return

  // Periodic flush. INTENTIONAL (audit 08 LOW, documented-not-changed): this
  // interval + the visibilitychange handler are process-lifetime singletons
  // with no teardown. They are meant to live for the tab's entire life; after
  // logout the interval keeps firing but is harmless (queue is empty and
  // events are consent-gated). No stopAnalytics() is exposed by design.
  timer = setInterval(flush, FLUSH_INTERVAL)

  // Flush on page hide (sendBeacon fallback)
  document.addEventListener('visibilitychange', visibilityFlushHandler)
}

function visibilityFlushHandler() {
  if (document.visibilityState === 'hidden') {
    flush()
  }
}

// Type augmentation for gtag
declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void
  }
}
