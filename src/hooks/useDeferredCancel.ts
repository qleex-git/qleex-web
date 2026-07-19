'use client'

import { useCallback, useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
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
import { UNREAD_KEY } from '@/hooks/useNotifications'
import { getDeviceId } from '@/lib/device-id'
import { useAuthStore } from '@/stores/auth'

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080'
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const DEFAULT_UNDO_MS = 5000

interface PendingCancel {
  bookingId: string
  /** Pre-cancel snapshot of every ['bookings'] cache entry — undo/409 restores from it. */
  bookingsSnapshot: BookingQuerySnapshots
  timer: ReturnType<typeof setTimeout>
}

/**
 * Best-effort flush for a cancel whose 5s undo window is cut short by the page going
 * away (tab hidden / pagehide / in-app navigation can't await). MUST be `fetch` with
 * `keepalive`, NOT `sendBeacon`: this API authenticates with a Bearer header, and
 * `sendBeacon` cannot set headers (it would 401 → silently lost cancel — same reasoning
 * as {@link flushMoveBeacon}). Fire-and-forget. Cancel is idempotent server-side, so a
 * duplicate against the timer-commit is harmless (returns 409, no state change) — no
 * dedup token is needed, unlike the move beacon's `moveId`.
 */
function flushCancelBeacon(p: PendingCancel): void {
  // Defence-in-depth: bookingId is interpolated into the request URL and the request
  // carries a Bearer token. It always originates from a server-loaded booking (a UUID),
  // but assert the shape before sending so a malformed id can never bend the path/origin
  // the token is sent to. Fail closed (the cancel is then only attempted via the timer).
  if (!UUID_RE.test(p.bookingId)) return
  const token = useAuthStore.getState().accessToken
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  const deviceId = getDeviceId()
  if (deviceId) headers['X-Device-Id'] = deviceId
  try {
    // Mirrors bookingsApi.cancel(id) — DELETE /app/bookings/{id} with an (empty) JSON
    // body; the endpoint reads an optional `reason` we don't supply on the beacon path.
    void fetch(`${API_BASE}/api/v1/app/bookings/${p.bookingId}`, {
      method: 'DELETE',
      headers,
      body: JSON.stringify({}),
      keepalive: true,
    }).catch(() => { /* page is leaving — nothing to recover here */ })
  } catch {
    // keepalive payload too large / fetch unavailable — non-fatal.
  }
}

/**
 * Deferred-undo for the CLIENT booking cancel. On confirm we apply the cancel
 * optimistically (the row flips to CANCELLED instantly via the shared
 * {@link useBookingLock} pendingPatch) and show a 5s "Отменить" toast; the real
 * DELETE `/app/bookings/{id}` is only called when the window elapses. Undo cancels
 * with NO cancel API call — it restores the pre-cancel snapshot. A post-window failure
 * reverts with the same 409 / offline copy as {@link useCancelBooking}. Coalesces a
 * repeat-cancel of the same booking, preserving the ORIGINAL snapshot so undo always
 * lands on the true pre-cancel state.
 *
 * Faithful adaptation of {@link useDeferredMove}: same lock/snapshot helpers, same
 * ref-syncing + mount-once cleanup, same keepalive beacon on page-leave. Only the
 * transported mutation differs (cancel vs move) — cancel needs no `moveId` because the
 * backend cancel is idempotent, and it snapshots only ['bookings'] (the client's view),
 * matching useCancelBooking rather than move's in-place calendar patch.
 */
export function useDeferredCancel(undoMs: number = DEFAULT_UNDO_MS) {
  const qc = useQueryClient()
  const { lock, unlock } = useBookingLock()
  // useBookingLock returns fresh fn identities each render — keep them in refs so the
  // mount-once effect (and the stable callbacks) always call the latest without
  // re-subscribing listeners or re-arming the unmount-commit cleanup. Synced in an
  // effect (writing a ref during render is disallowed; the sync runs before any event).
  const lockRef = useRef(lock)
  const unlockRef = useRef(unlock)
  const commitNowRef = useRef<(bookingId: string) => Promise<void>>(async () => {})
  const pending = useRef(new Map<string, PendingCancel>())

  const reconcile = useCallback(() => {
    // Match useCancelBooking.onSettled — no ['salonCalendar'] (client cancel doesn't touch it).
    qc.invalidateQueries({ queryKey: BOOKINGS_KEY })
    qc.invalidateQueries({ queryKey: CALENDAR_KEY })
    qc.invalidateQueries({ queryKey: [...UNREAD_KEY] })
  }, [qc])

  const revert = useCallback((p: PendingCancel) => {
    restoreAllBookingQueries(qc, p.bookingsSnapshot)
    unlockRef.current(p.bookingId)
    reconcile()
  }, [qc, reconcile])

  const commitNow = useCallback(async (bookingId: string) => {
    const p = pending.current.get(bookingId)
    if (!p) return
    clearTimeout(p.timer)
    pending.current.delete(bookingId)
    // Dismiss the "Отменить" toast so its now-inert undo action isn't shown after the
    // commit completes (e.g. on unmount-commit the toast would otherwise linger).
    toast.dismiss(bookingId)
    try {
      await bookingsApi.cancel(p.bookingId)
      unlockRef.current(p.bookingId)
      reconcile()
    } catch (err) {
      revert(p)
      toast.error(
        axios.isAxiosError(err) && err.response?.status === 409
          ? 'Запись уже отменена или изменена'
          : 'Не удалось отменить. Проверьте соединение.',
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
    // Dismiss the addressable undo toast (it carries id=bookingId) so its now-inert
    // "Отменить" action doesn't linger for the rest of the window after the user undid.
    toast.dismiss(bookingId)
    // No cancel API call — revert restores the pre-cancel snapshot + unlocks. The
    // reconcile it issues is a background READ that re-syncs the (unchanged) server
    // state, never the cancel mutation. Mirrors useDeferredMove.undo exactly.
    revert(p)
  }, [revert])

  const enqueueCancel = useCallback((bookingId: string) => {
    // Coalesce a repeat-cancel: keep the ORIGINAL snapshot so undo reverts to the true
    // pre-cancel state (a second snapshot would capture the already-CANCELLED optimistic
    // cache), but re-arm the timer.
    const existing = pending.current.get(bookingId)
    if (existing) clearTimeout(existing.timer)
    const bookingsSnapshot = existing?.bookingsSnapshot ?? snapshotAllBookingQueries(qc)

    // Optimistic apply via the shared lock pendingPatch path (survives a refetch during
    // the buffer). Same patch as useCancelBooking's onMutate.
    lockRef.current(bookingId, 'cancel', { status: 'CANCELLED' })
    applyPendingPatchesToAllBookingQueries(qc)

    const timer = setTimeout(() => { void commitNowRef.current(bookingId) }, undoMs)
    pending.current.set(bookingId, { bookingId, bookingsSnapshot, timer })

    toast.success('Запись отменена', {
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
        flushCancelBeacon(p)
        // The beacon has taken over the cancel — dismiss the still-live "Отменить" toast so it
        // can't linger as a dead affordance on tab-return: `pending` is cleared below, so its
        // undo would silently no-op while the cancel is already committed. Leaving the toast up
        // would falsely imply the cancel is still reversible.
        toast.dismiss(p.bookingId)
        // Release the lock NOW — the beacon owns the cancel from here. Leaving the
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
      // In-app unmount (e.g. tab switch): commit pending normally — the JS context lives
      // on, so the async settle + 409 handling still run. (On a HARD navigation the
      // cleanup fires before pagehide and this axios request is killed mid-flight; the
      // keepalive beacon path covers tab-close/background, which is the case that
      // actually loses work. Accepted limitation — identical to useDeferredMove.)
      for (const id of [...queue.keys()]) void commitNowRef.current(id)
    }
  }, [])

  return { enqueueCancel, undo }
}
