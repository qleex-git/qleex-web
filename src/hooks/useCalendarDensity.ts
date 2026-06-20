'use client'

import { useCallback, useEffect, useState } from 'react'
import { DENSITY_HOUR_HEIGHT, DENSITY_ORDER, type CalendarDensity } from '@/components/master/calendar/calendar-utils'

const STORAGE_KEY = 'qleex.calendar.density'

function isDensity(v: string | null): v is CalendarDensity {
  return v === 'compact' || v === 'normal' || v === 'comfortable'
}

/**
 * Persistent vertical-density preference for the solo day calendar (B4). Default
 * `normal`. The persisted value is read in an effect AFTER mount (never during
 * render) so SSR and the first client render agree → no hydration mismatch. Returns
 * the active px-per-hour plus setters used by the density toggle and pinch gesture.
 */
export function useCalendarDensity() {
  const [density, setDensity] = useState<CalendarDensity>('normal')

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY)
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (isDensity(stored) && stored !== 'normal') setDensity(stored)
    } catch {
      // localStorage unavailable — keep the default.
    }
  }, [])

  const persist = useCallback((next: CalendarDensity) => {
    setDensity(next)
    try {
      window.localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Non-fatal — the in-memory value still drives this session.
    }
  }, [])

  // Step the density one notch (clamped). dir +1 = more comfortable, -1 = more compact.
  const step = useCallback((dir: 1 | -1) => {
    setDensity((cur) => {
      const idx = DENSITY_ORDER.indexOf(cur)
      const nextIdx = Math.max(0, Math.min(DENSITY_ORDER.length - 1, idx + dir))
      const next = DENSITY_ORDER[nextIdx]!
      try { window.localStorage.setItem(STORAGE_KEY, next) } catch { /* ignore */ }
      return next
    })
  }, [])

  return {
    density,
    hourHeight: DENSITY_HOUR_HEIGHT[density],
    setDensity: persist,
    step,
  }
}
