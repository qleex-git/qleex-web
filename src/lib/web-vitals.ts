import { track } from './analytics'

const reportedRoutes = new Set<string>()
let inpMax = 0
let clsTotal = 0
let sessionReported = false
// Idempotency guard (same shape as analytics.ts / chunk-reload-guard.ts): a
// second call would otherwise stack duplicate PerformanceObservers +
// visibilitychange listeners → double-counted vitals + leaked listeners.
let installed = false

/**
 * Reset web-vitals dedup state on logout. Without this, the next user
 * inherits "LCP for /home already reported" and we under-count vitals per
 * account on shared devices. Called from `clearUserScopedClientState`.
 */
export function clearReportedRoutes() {
  reportedRoutes.clear()
  inpMax = 0
  clsTotal = 0
  sessionReported = false
}

export function initWebVitals() {
  if (typeof window === 'undefined' || typeof PerformanceObserver === 'undefined') return
  if (installed) return
  installed = true

  // LCP
  try {
    const lcpObs = new PerformanceObserver((list) => {
      const entries = list.getEntries()
      const last = entries[entries.length - 1]
      if (!last) return
      const route = window.location.pathname
      if (reportedRoutes.has(`lcp:${route}`)) return
      reportedRoutes.add(`lcp:${route}`)
      track('web_vital_lcp', { value: Math.round(last.startTime), route })
    })
    lcpObs.observe({ type: 'largest-contentful-paint', buffered: true })
  } catch { /* unsupported */ }

  // INP (via event timing)
  try {
    const inpObs = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const dur = (entry as PerformanceEventTiming).duration
        if (dur > inpMax) inpMax = dur
      }
    })
    inpObs.observe({ type: 'event', buffered: true })

    // Report INP once on page hide
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && inpMax > 0 && !sessionReported) {
        sessionReported = true
        track('web_vital_inp', { value: Math.round(inpMax) })
      }
    })
  } catch { /* unsupported */ }

  // CLS
  try {
    const clsObs = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = entry as PerformanceEntry & { hadRecentInput?: boolean; value?: number }
        if (!shift.hadRecentInput && shift.value) {
          clsTotal += shift.value
        }
      }
    })
    clsObs.observe({ type: 'layout-shift', buffered: true })

    // Report CLS once on page hide
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && clsTotal > 0) {
        const route = window.location.pathname
        if (reportedRoutes.has(`cls:${route}`)) return
        reportedRoutes.add(`cls:${route}`)
        track('web_vital_cls', { value: Math.round(clsTotal * 1000) / 1000, route })
      }
    })
  } catch { /* unsupported */ }
}

interface PerformanceEventTiming extends PerformanceEntry {
  duration: number
}
