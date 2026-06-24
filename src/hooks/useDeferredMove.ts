'use client'

import { useCallback, useEffect, useRef } from 'react'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { toast } from 'sonner'
import { bookingsApi } from '@/lib/api'
import {
  useBookingLock,
  applyPendingPatchesToAllBookingQueries,
  snapshotAllBookingQueries,
  restoreAllBookingQueries,
  type BookingQuerySnapshots,
} from '@/hooks/useBookingLock'
import { CALENDAR_KEY } from '@/hooks/useCalendarBookings'
import { BOOKINGS_KEY } from '@/hooks/useBookings'
import { hapticSuccess } from '@/lib/haptics'
import { getDeviceId } from '@/lib/device-id'
import { useAuthStore } from '@/stores/auth'
import type { Booking } from '@/types/api'

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080'
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const DEFAULT_UNDO_MS = 5000

type CalSnapshot = ReturnType<QueryClient['getQueriesData']>

interface PendingMove {
  bookingId: string
  /** Shared by the timer-commit AND the keepalive flush → the backend dedupes on it. */
  moveId: string
  startsAt: string
  notifyClient: boolean
  bookingsSnapshot: BookingQuerySnapshots
  calSnapshot: CalSnapshot
  timer: ReturnType<typeof setTimeout>
}

function findDurationMs(qc: QueryClient, bookingId: string): number | null {
  for (const queryKey of [CALENDAR_KEY, BOOKINGS_KEY]) {
    for (const [, data] of qc.getQueriesData<Booking[]>({ queryKey })) {
      const b = Array.isArray(data) ? data.find((x) => x.id === bookingId) : undefined
      if (b) return new Date(b.endsAt).getTime() - new Date(b.startsAt).getTime()
    }
  }
  return null
}

/**
 * Best-effort flush for a move whose 5s undo window is cut short by the page going
 * away (tab hidden / pagehide / in-app navigation can't await). MUST be `fetch` with
 * `keepalive`, NOT `sendBeacon`: this API authenticates with a Bearer header, and
 * `sendBeacon` cannot set headers (it would 401 → silently lost move — review-Critical).
 * Fire-and-forget; the shared `moveId` makes it idempotent against the timer-commit.
 */
function flushMoveBeacon(p: PendingMove): void {
  // Defence-in-depth: bookingId is interpolated into the request URL and the request
  // carries a Bearer token. It always originates from a server-loaded booking (a UUID),
  // but assert the shape before sending so a malformed id can never bend the path/origin
  // the token is sent to. Fail closed (the move is then only attempted via the timer).
  if (!UUID_RE.test(p.bookingId)) return
  const token = useAuthStore.getState().accessToken
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  const deviceId = getDeviceId()
  if (deviceId) headers['X-Device-Id'] = deviceId
  try {
    void fetch(`${API_BASE}/api/v1/app/bookings/${p.bookingId}/move`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ startsAt: p.startsAt, moveId: p.moveId, notifyClient: p.notifyClient }),
      keepalive: true,
    }).catch(() => { /* page is leaving — nothing to recover here */ })
  } catch {
    // keepalive payload too large / fetch unavailable — non-fatal.
  }
}

/**
 * Deferred-undo for the solo-calendar drag-move (B2). On drop we apply the move
 * optimistically (instant) and show a 5s "Отменить" toast; the real `/move` API is
 * only called when the window elapses. Undo cancels with NO network call. Reuses the
 * {@link useBookingLock} pendingPatch path so Batch-1 `applyPendingPatches` survives a
 * `refetchInterval`/`select` during the buffer. A post-buffer 409 (a client grabbed the
 * slot while we waited) reverts with an explicit toast. Coalesces re-drags of the same
 * booking, preserving the ORIGINAL snapshot so undo always lands on the true pre-drag time.
 *
 * Only the drag path is deferred — RescheduleSheet / salon-drag stay immediate.
 */
export function useDeferredMove(undoMs: number = DEFAULT_UNDO_MS) {
  const qc = useQueryClient()
  const { lock, unlock } = useBookingLock()
  // useBookingLock returns fresh fn identities each render — keep them in refs so the
  // mount-once effect (and the stable callbacks) always call the latest without
  // re-subscribing listeners or re-arming the unmount-commit cleanup. Synced in an
  // effect (writing a ref during render is disallowed; the sync runs before any event).
  const lockRef = useRef(lock)
  const unlockRef = useRef(unlock)
  const commitNowRef = useRef<(bookingId: string) => Promise<void>>(async () => {})
  const pending = useRef(new Map<string, PendingMove>())

  const reconcile = useCallback(() => {
    qc.invalidateQueries({ queryKey: BOOKINGS_KEY })
    qc.invalidateQueries({ queryKey: CALENDAR_KEY })
    qc.invalidateQueries({ queryKey: ['salonCalendar'] })
  }, [qc])

  const revert = useCallback((p: PendingMove) => {
    restoreAllBookingQueries(qc, p.bookingsSnapshot)
    for (const [key, data] of p.calSnapshot) qc.setQueryData(key, data)
    unlockRef.current(p.bookingId)
    reconcile()
  }, [qc, reconcile])

  const commitNow = useCallback(async (bookingId: string) => {
    const p = pending.current.get(bookingId)
    if (!p) return
    clearTimeout(p.timer)
    pending.current.delete(bookingId)
    // Dismiss the "Отменить" toast so it's not shown after the commit completes (e.g. on view-switch
    // unmount the toast would otherwise stay visible with a now-meaningless undo action).
    toast.dismiss(bookingId)
    try {
      await bookingsApi.move(p.bookingId, { startsAt: p.startsAt, moveId: p.moveId, notifyClient: p.notifyClient })
      hapticSuccess()
      unlockRef.current(p.bookingId)
      reconcile()
    } catch (err) {
      revert(p)
      toast.error(
        axios.isAxiosError(err) && err.response?.status === 409
          ? 'Слот занят, перенос отменён'
          : 'Не удалось перенести запись',
      )
    }
  }, [revert, reconcile])

  // Keep the latest closures reachable from the mount-once effect / timers.
  useEffect(() => {
    lockRef.current = lock
    unlockRef.current = unlock
    commitNowRef.current = commitNow
  })

  const undo = useCallback((bookingId: string) => {
    const p = pending.current.get(bookingId)
    if (!p) return
    clearTimeout(p.timer)
    pending.current.delete(bookingId)
    // Dismiss the addressable undo toast (it carries id=bookingId) so its now-inert "Отменить" action
    // doesn't linger on screen for the rest of the undo window after the user already undid the move.
    toast.dismiss(bookingId)
    revert(p)
  }, [revert])

  const enqueueMove = useCallback((args: { bookingId: string; startsAt: string; notifyClient: boolean }) => {
    const { bookingId, startsAt, notifyClient } = args

    // Coalesce a re-drag: keep the ORIGINAL snapshot so undo reverts to the true
    // pre-drag time, but retarget + re-arm the timer.
    const existing = pending.current.get(bookingId)
    if (existing) clearTimeout(existing.timer)
    const bookingsSnapshot = existing?.bookingsSnapshot ?? snapshotAllBookingQueries(qc)
    const calSnapshot = existing?.calSnapshot ?? qc.getQueriesData<Booking[]>({ queryKey: CALENDAR_KEY })

    // Optimistic apply (duration-preserving) via the shared lock pendingPatch path.
    const newStart = new Date(startsAt)
    const durMs = findDurationMs(qc, bookingId)
    const patch: Partial<Booking> = {
      startsAt: newStart.toISOString(),
      ...(durMs != null ? { endsAt: new Date(newStart.getTime() + durMs).toISOString() } : {}),
    }
    lockRef.current(bookingId, 'move', patch)
    applyPendingPatchesToAllBookingQueries(qc)
    if (durMs != null) {
      for (const [key, data] of qc.getQueriesData<Booking[]>({ queryKey: CALENDAR_KEY })) {
        if (!Array.isArray(data) || !data.some((b) => b.id === bookingId)) continue
        qc.setQueryData<Booking[]>(key, data.map((b) => (b.id === bookingId ? { ...b, ...patch } : b)))
      }
    }

    // Fresh moveId per intended target — the prior (coalesced) one never committed.
    const moveId = crypto.randomUUID()
    const timer = setTimeout(() => { void commitNowRef.current(bookingId) }, undoMs)
    pending.current.set(bookingId, { bookingId, moveId, startsAt, notifyClient, bookingsSnapshot, calSnapshot, timer })

    toast.success('Запись перенесена', {
      id: bookingId,
      action: { label: 'Отменить', onClick: () => undo(bookingId) },
      duration: undoMs,
    })
  }, [qc, undo, undoMs])

  // Background-flush + in-app-unmount handling. Mount-once (all refs inside), so the
  // cleanup's commit-pending only fires on a real unmount, never on a render churn.
  useEffect(() => {
    // The Map identity is stable for the component's life (useRef init-once); capture
    // it so the cleanup references the same instance lint can reason about.
    const queue = pending.current
    const flushBeacon = () => {
      if (queue.size === 0) return
      for (const p of queue.values()) {
        clearTimeout(p.timer)
        flushMoveBeacon(p)
        // Release the lock NOW — the beacon owns the move from here. Leaving the
        // pendingPatch set would block quick-actions on this booking and re-apply a
        // stale patch over fresh data for up to LOCK_TIMEOUT_MS on tab-return.
        unlockRef.current(p.bookingId)
      }
      // Page is leaving — leave the optimistic cache as-is; a return visit refetches.
      queue.clear()
    }
    const onVisibility = () => { if (document.visibilityState === 'hidden') flushBeacon() }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', flushBeacon)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', flushBeacon)
      // In-app unmount (e.g. day→week view switch): commit pending normally — the JS
      // context lives on, so the async settle + 409 handling still run. (On a HARD
      // navigation the cleanup fires before pagehide and this axios request is killed
      // mid-flight; the keepalive beacon path covers tab-close/background, which is the
      // case that actually loses work. Accepted limitation.)
      for (const id of [...queue.keys()]) void commitNowRef.current(id)
    }
  }, [])

  return { enqueueMove, undo }
}
