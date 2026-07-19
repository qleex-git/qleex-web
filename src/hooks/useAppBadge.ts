'use client'

import { useEffect } from 'react'

// Badging API — https://developer.mozilla.org/en-US/docs/Web/API/Badging_API
// Not in every lib.dom yet; narrow the shape we use.
type BadgeNavigator = Navigator & {
  setAppBadge?: (count?: number) => Promise<void>
  clearAppBadge?: () => Promise<void>
}

/**
 * Mirrors an unread `count` onto the installed-PWA app-icon badge
 * (`navigator.setAppBadge`). No-op where the API is unsupported (all non-installed
 * browsers, iOS < 16.4). On iOS the count is stored and only becomes visible once
 * the user has granted notification permission — calling it early is harmless.
 *
 * Server-authoritative: pass the same unread total the in-app tab badges show, so
 * the OS icon and the in-app UI never disagree. Clears to no badge at 0.
 */
export function useAppBadge(count: number | undefined) {
  useEffect(() => {
    if (typeof navigator === 'undefined') return
    const nav = navigator as BadgeNavigator
    if (!nav.setAppBadge || !nav.clearAppBadge) return

    const n = Math.max(0, Math.trunc(count ?? 0))
    // Promises reject only in exotic states (e.g. cross-origin iframe) — swallow.
    if (n > 0) nav.setAppBadge(n).catch(() => {})
    else nav.clearAppBadge().catch(() => {})
  }, [count])
}
