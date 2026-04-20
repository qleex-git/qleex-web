'use client'

import { useEffect, useState } from 'react'

/**
 * SSR-safe "today" hook.
 *
 * Returns `null` during the first render (server + initial hydration) so that
 * markup matches what the server emitted. After mount, returns a Date snapshot
 * and refreshes once at local midnight so the value never goes stale.
 *
 * Why a hook (and not just `new Date()` in the body):
 *   - calling `new Date()` during render produces different values on server
 *     vs. client → React logs hydration warnings, and any filter keyed on
 *     `today` can flip after hydration.
 *   - the local-midnight refresh fixes the audit's "stale today" sub-bug
 *     (DashboardIndividual rendered late evening keeps showing yesterday).
 */
export function useToday(): Date | null {
  const [today, setToday] = useState<Date | null>(null)

  // The whole point of this hook is to flip from `null` (SSR/initial render) to a real
  // Date AFTER the first commit so server and client markup agree. The lint rule warns
  // about cascading renders from setState-in-effect; here that is exactly the desired
  // behaviour — one extra render on mount swaps in the real value.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToday(new Date())

    const now = new Date()
    const nextMidnight = new Date(now)
    nextMidnight.setHours(24, 0, 0, 0)
    const ms = nextMidnight.getTime() - now.getTime()
    const t = window.setTimeout(() => setToday(new Date()), ms + 100)

    return () => window.clearTimeout(t)
  }, [])

  return today
}

/**
 * SSR-safe "today as toDateString()" — used for date-equality filtering.
 * Returns `null` during the first render so the caller can defer rendering
 * date-dependent content until hydration is complete.
 */
export function useTodayDateString(): string | null {
  const today = useToday()
  return today?.toDateString() ?? null
}
