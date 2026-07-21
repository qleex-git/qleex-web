import { resetBookingLock } from '@/hooks/useBookingLock'
import { clearReportedRoutes } from '@/lib/web-vitals'
import { clearAllSeenIds } from '@/hooks/useSeenIds'
import { useRecentAddresses } from '@/stores/useRecentAddresses'
import { clearAllOnboardingDrafts } from '@/lib/master-onboarding/draft'
import { resetPushSubscriptionOnLogout } from '@/hooks/usePushSubscription'

/**
 * Legacy localStorage keys that existed BEFORE the `users.ui_state` migration
 * (PR-1 / V67). They were device-scoped without a `userId` prefix, so they
 * leaked across accounts on the same browser — a new account inherited the
 * old account's dismissal. We wipe them on logout so the next user starts
 * with a clean slate.
 *
 * Note: keys that ARE properly user-scoped — e.g.
 * `qleex.installPrompt.${userId}.dismissedAt`, `fee-promo-celebration:v1:${userId}`,
 * `onboarding:profile-complete:v1:${userId}` — are intentionally NOT cleared.
 * The userId-suffix is precisely so they can coexist across accounts AND
 * survive logout (same user returning to the same device must stay dismissed).
 */
const LEGACY_LS_KEYS_TO_DELETE: readonly string[] = [
  'qleex.emailMissingBanner.dismissedAt',
  'push-prompt-dismissed-at',
  'qleex_route_mode',
  'qleex_preferred_map_provider',
  'qleex-install-dismissed',
  // Push opt-in is device-scoped; clearing it stops the next account from being
  // silently re-subscribed to the previous user's endpoint on a shared device.
  'qleex.push.optedIn',
  // Guest favourites (see lib/guest-favorites.ts). The login-time merge clears them
  // on success, but a merge whose POSTs failed keeps them on purpose so nothing is
  // lost on retry. That residue must not outlive the session: without this, the next
  // person to sign in on a shared device inherits the previous visitor's picks.
  'qleex-guest-favorites',
] as const

/**
 * Single cleanup point invoked from `useAuthStore.logout()`. Resets every
 * user-scoped piece of in-memory state and deletes legacy un-prefixed
 * localStorage keys that leaked across accounts.
 *
 * Does NOT touch:
 *  - `qleex-auth` (handled by the auth store itself — `set({user: null, ...})`)
 *  - `qleex-city`, `qleex-consent`, `qleex-installed`, `qleex-device-id`,
 *    `qleex_city_id`, `qleex_city_clarified` — device-bound by design
 *  - user-scoped localStorage keys with `${userId}` suffix — they're
 *    namespaced and must persist for the same user returning
 *  - React Query cache — `Providers.tsx` watches `isAuthenticated` and
 *    calls `queryClient.clear()` on auth drop
 */
export function clearUserScopedClientState(): void {
  resetBookingLock()
  clearReportedRoutes()
  clearAllSeenIds()
  clearAllOnboardingDrafts() // master onboarding draft (may hold name/city) — clear on logout
  // Wipe on-device PII so a shared device does not leak the previous
  // user's location history to the next signed-in account.
  useRecentAddresses.getState().clear()
  // Tear down this device's push subscription (async, fire-and-forget) so the
  // next account can't inherit the previous user's endpoint / notifications.
  void resetPushSubscriptionOnLogout()
  // Wipe the offline navigation-HTML cache so the next account can't view the
  // previous user's pages offline. Best-effort — no controller = nothing cached.
  if (typeof navigator !== 'undefined' && navigator.serviceWorker?.controller) {
    navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_NAV_CACHE' })
  }

  if (typeof localStorage === 'undefined') return
  for (const key of LEGACY_LS_KEYS_TO_DELETE) {
    try {
      localStorage.removeItem(key)
    } catch {
      // localStorage blocked (private mode, ITP, quota) — best-effort cleanup.
    }
  }
}

/**
 * Exported for tests that need to assert exact key set being cleared.
 * Not for runtime consumers.
 */
export const __LEGACY_LS_KEYS_TO_DELETE = LEGACY_LS_KEYS_TO_DELETE
