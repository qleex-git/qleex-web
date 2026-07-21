'use client'

import { useCallback, useEffect, useRef } from 'react'
import { hashKey, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { handleMutationError } from '@/lib/handle-mutation-error'
import type { ExceptionEntry } from './schedule-utils'

export const EXCEPTIONS_KEY = ['master', 'schedule-exceptions'] as const
export const DEFAULT_UNDO_MS = 5000

const EXCEPTIONS_HASH = hashKey(EXCEPTIONS_KEY)

/** Fallback for a commit that fails without the caller naming the action. */
const DEFAULT_COMMIT_ERROR = 'Изменение не применилось — расписание осталось прежним'

interface PendingException {
  /** The date the action is about — also the coalescing key and the toast id. */
  date: string
  /** Pre-action snapshot of the exceptions cache; undo restores from it. */
  snapshot: ExceptionEntry[] | undefined
  /** Kept past the optimistic write so a refetch mid-window can be re-layered. */
  optimistic: (prev: ExceptionEntry[]) => ExceptionEntry[]
  /** MUST settle: a rejection is what tells us to roll the optimistic write back. */
  commit: () => Promise<unknown>
  errorMessage: string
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
 *
 * `commit` returns a promise ON PURPOSE (`mutateAsync`, not `mutate`): the
 * optimistic write is a claim about server state, so the hook has to learn
 * whether the server took it. A rejection rolls the date back — see `rollback`.
 */
export function useDeferredException(undoMs: number = DEFAULT_UNDO_MS) {
  const qc = useQueryClient()
  const pending = useRef(new Map<string, PendingException>())

  /**
   * The commit failed — the server never took the change, so the optimistic row
   * must go. Restore ONLY this date from the pre-action snapshot: another date
   * may still be inside its own undo window, and a whole-list restore would
   * erase that pending choice too. Then invalidate, so the row that comes back
   * is the server's, not ours.
   */
  const rollback = useCallback((p: PendingException, err: unknown) => {
    qc.setQueryData<ExceptionEntry[]>(EXCEPTIONS_KEY, (cur) => {
      const restored = [
        ...(cur ?? []).filter((e) => e.date !== p.date),
        ...(p.snapshot ?? []).filter((e) => e.date === p.date),
      ]
      // A newer action on the SAME date may already be waiting out its own
      // window (coalescing commits the older one immediately) — its optimistic
      // view is the one the master is currently looking at, so re-layer it.
      const newer = pending.current.get(p.date)
      return newer ? newer.optimistic(restored) : restored
    })
    void qc.invalidateQueries({ queryKey: EXCEPTIONS_KEY })
    // A toast without this rollback would be the worst of both: the calendar
    // still showing the action as applied, next to a message saying it failed.
    handleMutationError(err, p.errorMessage)
  }, [qc])

  const commitNow = useCallback((date: string) => {
    const p = pending.current.get(date)
    if (!p) return
    clearTimeout(p.timer)
    pending.current.delete(date)
    toast.dismiss(date)
    // Called synchronously (fake-timer tests and the coalescing path both rely
    // on the request being issued before enqueue returns); only the failure
    // handling is deferred to the promise.
    try {
      void Promise.resolve(p.commit()).catch((err: unknown) => rollback(p, err))
    } catch (err) {
      rollback(p, err)
    }
  }, [rollback])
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
    (args: {
      date: string
      message: string
      optimistic: (prev: ExceptionEntry[]) => ExceptionEntry[]
      /** Must resolve/reject with the real mutation — `mutateAsync`, not `mutate`. */
      commit: () => Promise<unknown>
      /** Shown (with the server's message, if any) when the commit rejects. */
      errorMessage?: string
    }) => {
      // Coalesce a second action on the same date: keep the ORIGINAL snapshot so
      // undo lands on the true pre-action state, but commit the earlier action
      // first — the two writes are not commutative (upsert then delete ≠ delete).
      const existing = pending.current.get(args.date)
      const snapshot = existing ? existing.snapshot : qc.getQueryData<ExceptionEntry[]>(EXCEPTIONS_KEY)
      // Commit the earlier action through `commitNow` (not `existing.commit()`
      // raw) so its failure rolls back exactly like any other commit's.
      if (existing) commitNow(args.date)

      qc.setQueryData<ExceptionEntry[]>(EXCEPTIONS_KEY, (prev) => args.optimistic(prev ?? []))

      const timer = setTimeout(() => commitNowRef.current(args.date), undoMs)
      pending.current.set(args.date, {
        date: args.date,
        snapshot,
        optimistic: args.optimistic,
        commit: args.commit,
        errorMessage: args.errorMessage ?? DEFAULT_COMMIT_ERROR,
        timer,
      })

      toast.success(args.message, {
        id: args.date,
        action: { label: 'Отменить', onClick: () => undo(args.date) },
        duration: undoMs,
      })
    },
    [qc, commitNow, undo, undoMs],
  )

  /**
   * Keep pending optimistic writes on top of any SERVER refetch that lands
   * mid-window.
   *
   * The race this closes: two actions on one date inside 5s. Coalescing commits
   * the first for real, its `onSuccess` invalidates ['master','schedule-exceptions'],
   * and on any normal network latency that refetch resolves AFTER the second
   * action has already been painted — overwriting it with the state the master
   * just abandoned. It self-heals when the second commit lands, but until then
   * the calendar shows «выходной» for a date the master just set to особые часы.
   *
   * Only non-`manual` success actions are re-layered: `setQueryData` (ours,
   * including the write inside this handler) dispatches `manual: true`, so this
   * cannot loop.
   */
  useEffect(() => {
    return qc.getQueryCache().subscribe((event) => {
      if (pending.current.size === 0) return
      if (event.type !== 'updated') return
      if (event.query.queryHash !== EXCEPTIONS_HASH) return
      if (event.action.type !== 'success' || event.action.manual) return
      qc.setQueryData<ExceptionEntry[]>(EXCEPTIONS_KEY, (prev) => {
        let next = prev ?? []
        // Insertion order = the order the master chose them.
        for (const p of pending.current.values()) next = p.optimistic(next)
        return next
      })
    })
  }, [qc])

  // Mount-once (all state in refs) so the cleanup's flush only fires on a real
  // unmount. A pending write must not be silently dropped when the master
  // navigates away — commit it rather than lose it.
  useEffect(() => {
    const queue = pending.current
    return () => {
      for (const date of [...queue.keys()]) commitNowRef.current(date)
    }
  }, [])

  return { enqueue, undo, commitNow }
}
