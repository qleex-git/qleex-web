import type { QueryClient } from '@tanstack/react-query'
import type { Booking } from '@/types/api'

const LOCK_TIMEOUT_MS = 30_000

const inFlight = new Map<string, string>()
const pendingPatch = new Map<string, Partial<Booking>>()
const timers = new Map<string, ReturnType<typeof setTimeout>>()

function clearTimer(id: string) {
  const t = timers.get(id)
  if (t) {
    clearTimeout(t)
    timers.delete(id)
  }
}

/**
 * Wipe all in-flight locks, pending patches, and timeouts. Called from
 * `clearUserScopedClientState` on logout so the next user doesn't inherit
 * a phantom "this booking is being mutated" lock from the prior session.
 */
export function resetBookingLock() {
  for (const t of timers.values()) clearTimeout(t)
  timers.clear()
  inFlight.clear()
  pendingPatch.clear()
}

export function useBookingLock() {
  return {
    isLocked: (id: string) => inFlight.has(id),
    getAction: (id: string) => inFlight.get(id),
    lock: (id: string, action: string, patch: Partial<Booking>) => {
      clearTimer(id)
      inFlight.set(id, action)
      pendingPatch.set(id, patch)
      timers.set(id, setTimeout(() => {
        inFlight.delete(id)
        pendingPatch.delete(id)
        timers.delete(id)
      }, LOCK_TIMEOUT_MS))
    },
    unlock: (id: string) => {
      clearTimer(id)
      inFlight.delete(id)
      pendingPatch.delete(id)
    },
  }
}

/** Apply pending patches over any server data (survives refetch during in-flight). */
export function applyPendingPatches(bookings: Booking[]): Booking[] {
  if (pendingPatch.size === 0) return bookings
  return bookings.map(b => {
    const patch = pendingPatch.get(b.id)
    return patch ? { ...b, ...patch } : b
  })
}

/**
 * Apply pending patches to ALL booking cache entries (flat + status-scoped).
 * Use in onMutate optimistic updates to cover ['bookings'] and ['bookings', { status }].
 */
export function applyPendingPatchesToAllBookingQueries(qc: QueryClient): void {
  if (pendingPatch.size === 0) return
  const entries = qc.getQueriesData<Booking[]>({ queryKey: ['bookings'] })
  for (const [key, data] of entries) {
    if (!Array.isArray(data)) continue
    qc.setQueryData<Booking[]>(key, applyPendingPatches(data))
  }
}

/** Entry shape returned by getQueriesData — re-exported to type onMutate context. */
export type BookingQuerySnapshots = ReturnType<QueryClient['getQueriesData']>

/**
 * Snapshot every booking-scoped cache entry (base + filtered) before an optimistic
 * mutation so onError can restore all of them. Snapshotting only the base key misses
 * filtered variants like ['bookings', { status: 'PENDING' }] — the filtered view
 * would stay in its optimistic state until the next invalidation fires.
 */
export function snapshotAllBookingQueries(qc: QueryClient): BookingQuerySnapshots {
  return qc.getQueriesData({ queryKey: ['bookings'] })
}

export function restoreAllBookingQueries(qc: QueryClient, snapshots: BookingQuerySnapshots): void {
  for (const [key, data] of snapshots) {
    qc.setQueryData(key, data)
  }
}

/**
 * F130 — visible-for-tests reset of the module-level lock state. Tests that
 * share the JVM/Node module instance can otherwise leak `inFlight`/
 * `pendingPatch` rows across cases, producing flaky "still locked" failures.
 * Mirrors the `clearAllSeenIds` / `_resetLoginPromise` pattern elsewhere.
 */
export function _resetBookingLockForTests(): void {
  for (const t of timers.values()) clearTimeout(t)
  inFlight.clear()
  pendingPatch.clear()
  timers.clear()
}
