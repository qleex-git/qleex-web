import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { destroySession } from '@/lib/auth-session'
import { useRecentAddresses } from './useRecentAddresses'
import { clearAllSeenIds } from '@/hooks/useSeenIds'
import type { User } from '@/types/api'

interface AuthState {
  user: User | null
  accessToken: string | null
  refreshToken: string | null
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
      refreshToken: null,
      hydrated: false,
      isAuthenticated: false,
      setTokens: (accessToken) => {
        // RT is stored in HttpOnly cookie via /api/auth/session — not in JS state.
        // The second arg in the interface is kept for call-site symmetry only; ignored here.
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
        set({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false })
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
      migrate: (persisted: unknown) => {
        const p = persisted as { user?: unknown } | null
        if (!p?.user || typeof p.user !== 'object') return { user: null } as Partial<AuthState>
        return p as Partial<AuthState>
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
