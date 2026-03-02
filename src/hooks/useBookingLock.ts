import type { Booking } from '@/types/api'

const inFlight = new Map<string, string>()
const pendingPatch = new Map<string, Partial<Booking>>()

export function useBookingLock() {
  return {
    isLocked: (id: string) => inFlight.has(id),
    getAction: (id: string) => inFlight.get(id),
    lock: (id: string, action: string, patch: Partial<Booking>) => {
      inFlight.set(id, action)
      pendingPatch.set(id, patch)
    },
    unlock: (id: string) => {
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
