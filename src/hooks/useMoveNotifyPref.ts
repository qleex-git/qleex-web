'use client'

import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'qleex.calendar.notifyOnMove'

/**
 * Persistent "notify the client when I drag-move their booking" preference for the
 * solo calendar. Default ON (the move notification is the polite default; the master
 * opts OUT, not in). Read from localStorage in an effect AFTER mount — never during
 * render — so the server and the first client render agree on `true` and there is no
 * hydration mismatch (same rule the calendar density persistence will follow in B4).
 */
export function useMoveNotifyPref(): readonly [boolean, (next: boolean) => void] {
  const [notify, setNotify] = useState(true)

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY)
      // Deliberate one-shot sync from localStorage after mount — the SSR-safe
      // default is `true`; reading persisted state in render would hydrate-mismatch.
      // Same sanctioned pattern as the calendar NowLine bootstrap.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (stored === 'false') setNotify(false)
    } catch {
      // localStorage can throw (private mode / disabled) — keep the default-ON.
    }
  }, [])

  const update = useCallback((next: boolean) => {
    setNotify(next)
    try {
      window.localStorage.setItem(STORAGE_KEY, String(next))
    } catch {
      // Non-fatal — the in-memory value still drives this session.
    }
  }, [])

  return [notify, update] as const
}
