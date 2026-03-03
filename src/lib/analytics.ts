import { api } from './axios'

interface TrackEvent {
  eventName: string
  sessionId: string | null
  properties?: Record<string, unknown>
  pageUrl: string
  referrer: string
  deviceType: string
  platform: string
  timestamp: number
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

export function track(eventName: string, properties?: Record<string, unknown>) {
  if (typeof window === 'undefined') return

  const event: TrackEvent = {
    eventName,
    sessionId: getSessionId(),
    properties,
    pageUrl: window.location.pathname,
    referrer: document.referrer,
    deviceType: getDeviceType(),
    platform: getPlatform(),
    timestamp: Date.now(),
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
