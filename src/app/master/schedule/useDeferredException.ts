'use client'

import { useCallback, useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { ExceptionEntry } from './schedule-utils'

export const EXCEPTIONS_KEY = ['master', 'schedule-exceptions'] as const
export const DEFAULT_UNDO_MS = 5000

interface PendingException {
  /** The date the action is about — also the coalescing key and the toast id. */
  date: string
  /** Pre-action snapshot of the exceptions cache; undo restores from it. */
  snapshot: ExceptionEntry[] | undefined
  commit: () => void
  timer: ReturnType<typeof setTimeout>
}

/**
 * Deferred-undo for the per-date schedule exceptions (выходной / особые часы /
 * назад в рабочий день).
 *
 * Faithful adaptation of {@link import('@/hooks/useDeferredCancel')} — same
 * snapshot-then-apply-optimistically shape, same 5s addressable toast, same
 * «undo makes NO API call, it restores the snapshot», same commit-on-unmount.
 * Only the transported mutation differs.
 *
 * Why it applies here at all: unlike the weekly PUT, an exception write has no
 * server-side cascade (`upsertScheduleException` validates and upserts — it
 * cancels nothing), so a 5s window is a complete undo, not a partial one. What
 * it fixes is the silence: the write used to land instantly with no toast and
 * no way back, while the PUT next to it asked twice — the same screen treating
 * the reversible action as heavier than the irreversible one.
 *
 * There is no keepalive beacon (unlike the cancel): dropping a not-yet-committed
 * exception on page-leave loses a preference, not a booking, and re-doing it is
 * one tap.
 */
export function useDeferredException(undoMs: number = DEFAULT_UNDO_MS) {
  const qc = useQueryClient()
  const pending = useRef(new Map<string, PendingException>())

  const commitNow = useCallback((date: string) => {
    const p = pending.current.get(date)
    if (!p) return
    clearTimeout(p.timer)
    pending.current.delete(date)
    toast.dismiss(date)
    p.commit()
  }, [])
  const commitNowRef = useRef(commitNow)
  useEffect(() => { commitNowRef.current = commitNow })

  const undo = useCallback((date: string) => {
    const p = pending.current.get(date)
    if (!p) return
    clearTimeout(p.timer)
    pending.current.delete(date)
    // Dismiss the addressable toast so its now-inert "Отменить" can't linger.
    toast.dismiss(date)
    qc.setQueryData(EXCEPTIONS_KEY, p.snapshot)
  }, [qc])

  /**
   * Apply `optimistic` to the cached exception list immediately, show a 5s undo
   * toast, and run `commit` (the real mutation) when the window elapses.
   */
  const enqueue = useCallback(
    (args: { date: string; message: string; optimistic: (prev: ExceptionEntry[]) => ExceptionEntry[]; commit: () => void }) => {
      // Coalesce a second action on the same date: keep the ORIGINAL snapshot so
      // undo lands on the true pre-action state, but commit the earlier action
      // first — the two writes are not commutative (upsert then delete ≠ delete).
      const existing = pending.current.get(args.date)
      const snapshot = existing
        ? (clearTimeout(existing.timer), existing.commit(), existing.snapshot)
        : qc.getQueryData<ExceptionEntry[]>(EXCEPTIONS_KEY)

      qc.setQueryData<ExceptionEntry[]>(EXCEPTIONS_KEY, (prev) => args.optimistic(prev ?? []))

      const timer = setTimeout(() => commitNowRef.current(args.date), undoMs)
      pending.current.set(args.date, { date: args.date, snapshot, commit: args.commit, timer })

      toast.success(args.message, {
        id: args.date,
        action: { label: 'Отменить', onClick: () => undo(args.date) },
        duration: undoMs,
      })
    },
    [qc, undo, undoMs],
  )

  // Mount-once (all state in refs) so the cleanup's flush only fires on a real
  // unmount. A pending write must not be silently dropped when the master
  // navigates away — commit it rather than lose it.
  useEffect(() => {
    const queue = pending.current
    return () => {
      for (const date of [...queue.keys()]) commitNowRef.current(date)
    }
  }, [])

  return { enqueue, undo }
}
