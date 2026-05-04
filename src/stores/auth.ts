import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { destroySession } from '@/lib/auth-session'
import { useRecentAddresses } from './useRecentAddresses'
import { clearAllSeenIds } from '@/hooks/useSeenIds'
import type { User } from '@/types/api'

/**
 * F127: `refreshToken` was previously a `string | null` field that was
 * always `null` at runtime — the actual RT lives in an HttpOnly cookie set
 * via `/api/auth/session`, never reachable from JS. Keeping the field in
 * state surfaced a misleading "we have an RT" affordance to consumers and
 * required every test to spell `refreshToken: null` to construct a valid
 * `AuthState`. Removed from the interface and from initial / logout
 * resets. `setTokens` keeps the two-argument signature so existing call
 * sites (which legitimately receive `accessToken` + `refreshToken` from
 * the backend response and forward `refreshToken` to `createSession`) do
 * not need to change; the second arg is now explicitly named `_refresh`
 * to signal it is consumed elsewhere, not stored here.
 */
interface AuthState {
  user: User | null
  accessToken: string | null
  hydrated: boolean
  setTokens: (access: string, refresh: string) => void
  setAccessToken: (access: string) => void
  setUser: (user: User) => void
  logout: () => void
  isAuthenticated: boolean
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      hydrated: false,
      isAuthenticated: false,
      setTokens: (accessToken, _refresh) => {
        // RT is stored in HttpOnly cookie via /api/auth/session — not in JS state.
        // `_refresh` is intentionally unused here; callers pass it on to
        // `createSession()` separately to set the HttpOnly cookie.
        void _refresh
        set({ accessToken, isAuthenticated: true })
      },
      setAccessToken: (accessToken) => {
        set({ accessToken, isAuthenticated: true })
      },
      setUser: (user) => set({ user }),
      logout: () => {
        // Clear HttpOnly RT cookie. If the server call fails the local state is
        // still wiped so the tab cannot act as an authenticated client, but we
        // surface the error so ops can investigate a server-side auth outage.
        destroySession().catch((err) => {

          console.error('[auth] destroySession failed', err)
        })
        // Wipe on-device PII so a shared device does not leak the previous
        // user's location history to the next signed-in account.
        useRecentAddresses.getState().clear()
        // Reset module-level "seen" sets (master cards, etc.) so the next user
        // sees fresh entry animations instead of inheriting prior session state.
        clearAllSeenIds()
        set({ user: null, accessToken: null, isAuthenticated: false })
      },
    }),
    {
      name: 'qleex-auth',
      // Only persist user — tokens are NOT stored in localStorage anymore.
      // RT lives in HttpOnly cookie, AT lives in-memory only.
      partialize: (state) => ({
        user: state.user,
      }),
      // Bump when the User shape changes. Older payloads that don't match the
      // current User type are dropped rather than rehydrated into a broken state —
      // the next silent refresh via RT cookie will repopulate it.
      version: 1,
      // IMPORTANT: route by `version`. Zustand passes the persisted version as
      // the second argument; earlier iterations ignored it and ran a single
      // validator for every payload. When we bump to v2, the v0→v1 logic must
      // NOT run again on v1 payloads — the switch below makes each migration
      // step explicit and additive (re-audit N16).
      migrate: (persisted: unknown, version: number) => {
        const p = persisted as { user?: unknown } | null
        const dropped = { user: null } as Partial<AuthState>
        const validated = (): Partial<AuthState> => {
          if (!p?.user || typeof p.user !== 'object') return dropped
          return p as Partial<AuthState>
        }
        switch (version) {
          case 0: // pre-versioning payload — same shape rules as v1
            return validated()
          case 1: // current
            return validated()
          default:
            // Unknown/future version (corrupted store, downgrade, manual
            // edit). Drop rather than trust — a silent refresh via the RT
            // cookie will repopulate. Without this the old logic fell
            // through to v1 rules and rehydrated untrusted shape.
            return dropped
        }
      },
      onRehydrateStorage: () => (state) => {
        if (state) {
          // After rehydration, isAuthenticated is based on persisted user.
          // AT will be obtained via silent refresh from RT cookie.
          state.isAuthenticated = !!state.user
          state.hydrated = true
        } else {
          useAuthStore.setState({ hydrated: true })
        }
      },
    }
  )
)
