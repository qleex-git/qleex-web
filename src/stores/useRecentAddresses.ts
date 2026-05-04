'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Location, RecentAddress } from '@/lib/location/types'

/**
 * Recent addresses — client-only LRU stored in localStorage.
 *
 * Privacy: never leaves the browser. Saved addresses (HOME/WORK/OTHER)
 * live on the server in user_saved_addresses and show up as distinct
 * chips with explicit consent copy; recents are an ephemeral speed-up
 * and cleared on logout.
 */

const MAX_RECENT = 5

function hashLocation(loc: Location): string {
  const short = loc.shortAddress || loc.displayAddress
  const lat = loc.lat != null ? loc.lat.toFixed(3) : 'x'
  const lng = loc.lng != null ? loc.lng.toFixed(3) : 'x'
  return `${short}|${lat}|${lng}`
}

interface RecentAddressesState {
  recents: RecentAddress[]
  add: (loc: Location) => void
  remove: (hash: string) => void
  clear: () => void
}

export const useRecentAddresses = create<RecentAddressesState>()(
  persist(
    (set) => ({
      recents: [],
      add: (loc) => {
        if (!loc.displayAddress) return
        const hash = hashLocation(loc)
        set((state) => {
          const filtered = state.recents.filter((r) => r.hash !== hash)
          const next: RecentAddress = { hash, location: loc, usedAt: new Date().toISOString() }
          return { recents: [next, ...filtered].slice(0, MAX_RECENT) }
        })
      },
      remove: (hash) =>
        set((state) => ({ recents: state.recents.filter((r) => r.hash !== hash) })),
      clear: () => set({ recents: [] }),
    }),
    {
      name: 'qleex-recent-addresses',
      // Only persist recents — no derived state.
      partialize: (state) => ({ recents: state.recents }),
      // Bump when RecentAddress / Location shape changes. Older payloads are
      // dropped so we never render a malformed address from a prior schema.
      version: 1,
      // F126: version-aware migrate (parity with `auth.ts`/`city.ts`).
      // The dispatch arg is the persisted version; only migrate v0 → v1
      // explicitly. Unknown/future versions drop to empty rather than
      // trust an unfamiliar shape.
      migrate: (persisted: unknown, version: number) => {
        const empty: { recents: RecentAddress[] } = { recents: [] }
        const validate = (): { recents: RecentAddress[] } => {
          const p = persisted as { recents?: unknown } | null
          if (!Array.isArray(p?.recents)) return empty
          // Shallow shape check — every entry must have hash + location +
          // usedAt. A prior schema renamed `usedAt` would drop here.
          const filtered = (p.recents as unknown[]).filter(
            (r): r is RecentAddress =>
              !!r &&
              typeof r === 'object' &&
              typeof (r as RecentAddress).hash === 'string' &&
              typeof (r as RecentAddress).usedAt === 'string' &&
              !!(r as RecentAddress).location,
          )
          return { recents: filtered.slice(0, MAX_RECENT) }
        }
        switch (version) {
          case 0: // pre-versioning payload — same shape rules as v1
            return validate()
          case 1: // current — keep entries that pass the shape check
            return validate()
          default:
            // Corrupted / downgrade / future version — start fresh.
            return empty
        }
      },
    },
  ),
)
