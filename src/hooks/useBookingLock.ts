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
