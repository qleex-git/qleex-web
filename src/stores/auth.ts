import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { destroySession } from '@/lib/auth-session'
import { clearUserScopedClientState } from '@/lib/client-state-cleanup'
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
  // True while the on-load silent refresh (RT cookie → AT) is in flight.
  // Guards `useRequireAuth` from prompting login before the refresh resolves
  // — the reload race that logged users out on F5. NOT persisted.
  refreshing: boolean
  setTokens: (access: string, refresh: string) => void
  setAccessToken: (access: string) => void
  setUser: (user: User) => void
  setRefreshing: (refreshing: boolean) => void
  logout: () => void
  isAuthenticated: boolean
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      hydrated: false,
      refreshing: false,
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
      setRefreshing: (refreshing) => set({ refreshing }),
      logout: () => {
        // Clear HttpOnly RT cookie. If the server call fails the local state is
        // still wiped so the tab cannot act as an authenticated client, but we
        // surface the error so ops can investigate a server-side auth outage.
        destroySession().catch((err) => {
          console.error('[auth] destroySession failed', err)
        })
        // Single source-of-truth for clearing per-user client state: module-
        // level "seen" sets, in-flight booking locks, web-vitals dedup, recent
        // addresses, and legacy un-prefixed localStorage keys that leaked
        // across accounts before the V67 ui_state migration.
        clearUserScopedClientState()
        set({ user: null, accessToken: null, isAuthenticated: false, refreshing: false })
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
