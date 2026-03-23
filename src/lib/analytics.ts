import { api } from './axios'
import { getCurrentHostContext } from './urls'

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

function getAccessToken(): string | null {
  try {
    const raw = localStorage.getItem('qleex-auth')
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return parsed?.state?.accessToken ?? null
  } catch {
    return null
  }
}

async function flush() {
  if (queue.length === 0) return
  const batch = queue.splice(0, 50)

  const token = getAccessToken()
  const endpoint = token ? '/app/events' : '/public/events'

  try {
    await api.post(endpoint, { events: batch })
  } catch {
    // silently fail — analytics should not break the app
  }
}

const PII_PATTERNS = ['email', 'phone', 'token', 'password', 'otp', 'secret', 'authorization', 'access_key', 'refresh']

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

export function track(eventName: string, properties?: Record<string, unknown>) {
  if (typeof window === 'undefined') return

  warnPii(properties)

  const event: TrackEvent = {
    eventName,
    sessionId: getSessionId(),
    properties: { host_context: getCurrentHostContext(), ...properties },
    pageUrl: window.location.pathname + window.location.search,
    referrer: document.referrer,
    deviceType: getDeviceType(),
    platform: getPlatform(),
    timestamp: Date.now(),
    event_version: 1,
  }

  queue.push(event)

  // Forward conversion events to GA4
  if (typeof window.gtag === 'function') {
    const conversionEvents = ['auth_success', 'booking_confirmed', 'booking_success']
    if (conversionEvents.includes(eventName)) {
      window.gtag('event', eventName, properties ?? {})
    }
  }

  if (queue.length >= FLUSH_SIZE) {
    flush()
  }
}

export function initAnalytics() {
  if (typeof window === 'undefined') return

  // Periodic flush
  if (!timer) {
    timer = setInterval(flush, FLUSH_INTERVAL)
  }

  // Flush on page hide (sendBeacon fallback)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flush()
    }
  })
}

// Type augmentation for gtag
declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void
  }
}
