import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { destroySession } from '@/lib/auth-session'
import { clearUserScopedClientState } from '@/lib/client-state-cleanup'
import { resetLegacyClearedFlag } from '@/lib/device-id'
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
/**
 * Explicit session lifecycle — the source of truth for AUTH GUARDS and the
 * axios request-gate. Replaces the old ambiguous `isAuthenticated = !!user`
 * inference (which was `true` on F5 before the access token had been restored,
 * the root of the reload-logout race).
 *  - `unknown`        — store not yet hydrated from localStorage.
 *  - `bootstrapping`  — a persisted user exists; the silent refresh (RT cookie →
 *                       AT) is in flight. NOT yet safe to treat as logged-in for
 *                       data fetching, but chrome may render optimistically.
 *  - `authenticated`  — a live access token is present.
 *  - `degraded`       — a persisted user exists but the silent refresh hit a
 *                       TRANSIENT failure (backend 5xx / network / timeout), so
 *                       the AT is not yet restored. The session is NOT dead — the
 *                       RT cookie is intact — so we do NOT log out or prompt; we
 *                       render optimistically and self-heal (backoff + on
 *                       online/visible). Guards treat this exactly like
 *                       `bootstrapping`. Only a DEFINITIVE failure → `anonymous`.
 *  - `anonymous`      — no session (never logged in, or refresh failed / logout).
 */
export type SessionStatus = 'unknown' | 'bootstrapping' | 'authenticated' | 'degraded' | 'anonymous'

interface AuthState {
  user: User | null
  accessToken: string | null
  hydrated: boolean
  // True while the on-load silent refresh (RT cookie → AT) is in flight.
  // Guards `useRequireAuth` from prompting login before the refresh resolves
  // — the reload race that logged users out on F5. NOT persisted.
  refreshing: boolean
  // Explicit session lifecycle — use this (not `isAuthenticated`) for route
  // guards and the network-layer gate. NOT persisted.
  sessionStatus: SessionStatus
  // Set once at rehydration when a persisted user exists: a reload (F5) that
  // owes a silent refresh + a `whoami` revalidation. The axios request-gate may
  // restore the AT first (child effects run before Providers'), so Providers
  // keys its one-shot bootstrap off THIS flag — which the gate never touches —
  // rather than off `accessToken`, so the revalidation isn't skipped. Cleared by
  // Providers after the bootstrap. NOT persisted.
  bootstrapPending: boolean
  setTokens: (access: string, refresh: string) => void
  setAccessToken: (access: string) => void
  setUser: (user: User) => void
  setRefreshing: (refreshing: boolean) => void
  setBootstrapPending: (pending: boolean) => void
  // Enter the `degraded` end-state after a TRANSIENT silent-refresh failure:
  // keep the persisted user + RT cookie, stop the spinner, and let the recovery
  // routine (backoff + online/visible) restore the AT. Never deletes the cookie.
  setSessionDegraded: () => void
  /** `keepCookie: true` clears local state only — see the implementation note. */
  logout: (opts?: { keepCookie?: boolean }) => void
  // OPTIMISTIC: true when a persisted user exists (post-hydration). Kept loose
  // ON PURPOSE so chrome (top-bar avatar etc.) doesn't flash logged-out during
  // `bootstrapping`. It is NOT a guarantee of a live AT — data fetching is made
  // safe by the axios request-gate, and guards read `sessionStatus`.
  isAuthenticated: boolean
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      hydrated: false,
      refreshing: false,
      sessionStatus: 'unknown',
      bootstrapPending: false,
      isAuthenticated: false,
      setTokens: (accessToken, _refresh) => {
        // RT is stored in HttpOnly cookie via /api/auth/session — not in JS state.
        // `_refresh` is intentionally unused here; callers pass it on to
        // `createSession()` separately to set the HttpOnly cookie.
        void _refresh
        set({ accessToken, isAuthenticated: true, sessionStatus: 'authenticated' })
      },
      setAccessToken: (accessToken) => {
        set({ accessToken, isAuthenticated: true, sessionStatus: 'authenticated' })
      },
      setUser: (user) => set({ user }),
      setRefreshing: (refreshing) => set({ refreshing }),
      setBootstrapPending: (bootstrapPending) => set({ bootstrapPending }),
      setSessionDegraded: () =>
        // Keep `user` + the optimistic `isAuthenticated` so chrome doesn't flash
        // logged-out; leave `accessToken` null (the gate/recovery will restore
        // it). bootstrapPending is cleared so Providers' one-shot bootstrap won't
        // re-run — the recovery routine owns restoration from here.
        set({ sessionStatus: 'degraded', refreshing: false, bootstrapPending: false, isAuthenticated: true }),
      // `keepCookie` — clear LOCAL state only, leaving the RT cookie alone. Used when
      // this surface has no session but the cookie is still valid somewhere else
      // (BFF `reason: 'surface_mismatch'`). The logout route expires every historical
      // `qleex_rt` scope including the legacy `.qleex.com`-shared one, so calling it
      // here would end the user's session on EVERY surface — the 2026-07 bug.
      logout: (opts) => {
        if (!opts?.keepCookie) {
          // Clear HttpOnly RT cookie. If the server call fails the local state is
          // still wiped so the tab cannot act as an authenticated client, but we
          // surface the error so ops can investigate a server-side auth outage.
          destroySession().catch((err) => {
            console.error('[auth] destroySession failed', err)
          })
        }
        // Single source-of-truth for clearing per-user client state: module-
        // level "seen" sets, in-flight booking locks, web-vitals dedup, recent
        // addresses, and legacy un-prefixed localStorage keys that leaked
        // across accounts before the V67 ui_state migration.
        clearUserScopedClientState()
        // Re-arm the legacy `.qleex.com` qleex_did eviction latch so an in-tab
        // re-login (no reload) can evict a re-introduced legacy device cookie.
        resetLegacyClearedFlag()
        set({ user: null, accessToken: null, isAuthenticated: false, refreshing: false, sessionStatus: 'anonymous', bootstrapPending: false })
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
          // A persisted user means we EXPECT to be authenticated, but the AT is
          // memory-only and gone after reload → enter `bootstrapping` until the
          // silent refresh (RT cookie → AT) resolves to `authenticated` (success)
          // or `anonymous` (logout). `isAuthenticated` stays optimistic so chrome
          // doesn't flash logged-out; guards + the request-gate use `sessionStatus`.
          state.isAuthenticated = !!state.user
          state.sessionStatus = state.user ? 'bootstrapping' : 'anonymous'
          state.bootstrapPending = !!state.user
          state.hydrated = true
        } else {
          useAuthStore.setState({ hydrated: true, sessionStatus: 'anonymous', bootstrapPending: false })
        }
      },
    }
  )
)
