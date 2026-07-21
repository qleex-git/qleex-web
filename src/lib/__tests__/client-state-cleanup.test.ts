import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  clearUserScopedClientState,
  __LEGACY_LS_KEYS_TO_DELETE,
} from '../client-state-cleanup'

// V67 / PR-1: cleanup helper invoked from `useAuthStore.logout()`. Two
// non-negotiable behaviours:
//   1. Legacy un-prefixed localStorage keys (set before V67) get wiped.
//   2. User-scoped keys (`qleex.installPrompt.${userId}.*`,
//      `fee-promo-celebration:v1:${userId}`, `onboarding:profile-complete:v1:${userId}`)
//      are PRESERVED — that's the entire point of the userId suffix.

const resetBookingLock = vi.fn()
const clearReportedRoutes = vi.fn()
const clearAllSeenIds = vi.fn()
const clearRecentAddresses = vi.fn()
const resetPushSubscriptionOnLogout = vi.fn()

vi.mock('@/hooks/useBookingLock', () => ({
  resetBookingLock: () => resetBookingLock(),
}))
vi.mock('@/lib/web-vitals', () => ({
  clearReportedRoutes: () => clearReportedRoutes(),
}))
vi.mock('@/hooks/useSeenIds', () => ({
  clearAllSeenIds: () => clearAllSeenIds(),
}))
vi.mock('@/stores/useRecentAddresses', () => ({
  useRecentAddresses: { getState: () => ({ clear: clearRecentAddresses }) },
}))
vi.mock('@/hooks/usePushSubscription', () => ({
  resetPushSubscriptionOnLogout: () => resetPushSubscriptionOnLogout(),
}))

beforeEach(() => {
  localStorage.clear()
  resetBookingLock.mockClear()
  clearReportedRoutes.mockClear()
  clearAllSeenIds.mockClear()
  clearRecentAddresses.mockClear()
  resetPushSubscriptionOnLogout.mockClear()
})

describe('clearUserScopedClientState', () => {
  it('deletes every legacy un-prefixed localStorage key', () => {
    for (const k of __LEGACY_LS_KEYS_TO_DELETE) {
      localStorage.setItem(k, 'legacy-value')
    }
    clearUserScopedClientState()
    for (const k of __LEGACY_LS_KEYS_TO_DELETE) {
      expect(localStorage.getItem(k)).toBeNull()
    }
  })

  it('PRESERVES user-scoped keys (the entire point of the userId suffix)', () => {
    const userId = '00000000-0000-0000-0000-000000000001'
    const keepers = [
      `qleex.installPrompt.${userId}.dismissedAt`,
      `fee-promo-celebration:v1:${userId}`,
      `onboarding:profile-complete:v1:${userId}`,
    ]
    for (const k of keepers) {
      localStorage.setItem(k, 'survives-logout')
    }

    clearUserScopedClientState()

    for (const k of keepers) {
      expect(localStorage.getItem(k)).toBe('survives-logout')
    }
  })

  it('preserves device-natural keys (city, consent, install marker)', () => {
    const keepers = [
      'qleex-city',
      'qleex-consent',
      'qleex-installed',
      'qleex-device-id',
      'qleex_city_id',
      'qleex_city_clarified',
    ]
    for (const k of keepers) {
      localStorage.setItem(k, 'device-bound')
    }

    clearUserScopedClientState()

    for (const k of keepers) {
      expect(localStorage.getItem(k)).toBe('device-bound')
    }
  })

  it('calls every module-level resetter', () => {
    clearUserScopedClientState()
    expect(resetBookingLock).toHaveBeenCalledOnce()
    expect(clearReportedRoutes).toHaveBeenCalledOnce()
    expect(clearAllSeenIds).toHaveBeenCalledOnce()
    expect(clearRecentAddresses).toHaveBeenCalledOnce()
  })

  it('tears down the push subscription + clears the opt-in flag (shared-device isolation)', () => {
    expect(__LEGACY_LS_KEYS_TO_DELETE).toContain('qleex.push.optedIn')
    localStorage.setItem('qleex.push.optedIn', '1')
    clearUserScopedClientState()
    expect(localStorage.getItem('qleex.push.optedIn')).toBeNull()
    expect(resetPushSubscriptionOnLogout).toHaveBeenCalledOnce()
  })

  // Guest favourites are merged into the account at login and cleared on success —
  // but a merge whose POSTs failed deliberately KEEPS them on the device for retry.
  // On a shared device that residue would otherwise merge into whoever signs in next.
  it('clears guest favourites so a failed-merge residue cannot follow the next account', () => {
    expect(__LEGACY_LS_KEYS_TO_DELETE).toContain('qleex-guest-favorites')
    localStorage.setItem('qleex-guest-favorites', JSON.stringify({ v: 1, items: [{ id: 'm1', at: Date.now() }] }))
    clearUserScopedClientState()
    expect(localStorage.getItem('qleex-guest-favorites')).toBeNull()
  })

  it('survives localStorage throwing (private mode / quota)', () => {
    const original = Storage.prototype.removeItem
    Storage.prototype.removeItem = () => {
      throw new Error('QuotaExceededError')
    }
    // Should NOT throw — best-effort cleanup.
    expect(() => clearUserScopedClientState()).not.toThrow()
    Storage.prototype.removeItem = original
  })
})
