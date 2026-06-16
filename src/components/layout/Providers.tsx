'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import axios from 'axios'
import { ThemeProvider } from 'next-themes'
import * as Sentry from '@sentry/nextjs'
import { Toaster } from '@/components/ui/sonner'
import { ConsentProvider } from '@/components/consent/ConsentProvider'
import { ConsentGatedAnalytics } from '@/components/consent/ConsentGatedAnalytics'
import { ConsentBanner } from '@/components/consent/ConsentBanner'
import { MotionProvider } from '@/components/shared/MotionProvider'
import { AuthSheetHost } from '@/components/auth/AuthSheetHost'
import { ReacceptanceModal } from '@/components/legal/ReacceptanceModal'
import { track } from '@/lib/analytics'
import { HostContextProvider } from '@/hooks/useHostContext'
import { TMAProvider } from '@/hooks/useTelegramApp'
import { registerServiceWorker } from '@/lib/sw-register'
import { installChunkReloadGuard } from '@/lib/chunk-reload-guard'
import { refreshSession, subscribeToTokenBroadcast } from '@/lib/auth-session'
import { authApi } from '@/lib/api/auth'
import { Suspense, useEffect, useRef, useState } from 'react'
import { useAuthStore } from '@/stores/auth'
import type { HostContext } from '@/lib/routes'

export function Providers({
  children,
  hostContext = 'dev',
  gaId,
  nonce,
}: {
  children: React.ReactNode
  hostContext?: HostContext
  gaId?: string
  nonce?: string
}) {
  const isClientHost = hostContext === 'client' || hostContext === 'dev'

  useEffect(() => {
    registerServiceWorker()
    // Auto-recover the blank-page-after-deploy case (stale code-split chunk →
    // ChunkLoadError) with a one-shot hard reload.
    installChunkReloadGuard()
  }, [])

  // Silent refresh: on page load, if user is persisted but no AT in memory,
  // exchange the HttpOnly RT cookie for a fresh access token.
  //
  // `refreshing` is set for the whole bootstrap (refresh + whoami) so the
  // `useRequireAuth` guard waits instead of bouncing to login before the AT is
  // restored — the reload race that logged users out on F5.
  const hydrated = useAuthStore((s) => s.hydrated)
  // Key the one-shot bootstrap off `bootstrapPending` (set at rehydration for a
  // persisted user), NOT off `accessToken`: the axios request-gate runs from
  // child effects (which fire before this parent effect) and may have already
  // restored the AT — keying off the token would then SKIP the whoami
  // revalidation on F5. The gate never touches `bootstrapPending`, so this still
  // fires exactly once per reload; a fresh login doesn't set the flag, so no
  // redundant post-login refresh.
  const bootstrapPending = useAuthStore((s) => s.bootstrapPending)
  const refreshedRef = useRef(false)
  useEffect(() => {
    if (!hydrated || !bootstrapPending || refreshedRef.current) return
    refreshedRef.current = true
    const store = useAuthStore.getState()
    store.setRefreshing(true)
    // Reuse the AT if the gate already restored it (no redundant rotation);
    // otherwise perform the silent refresh ourselves. Either way, revalidate.
    const existing = useAuthStore.getState().accessToken
    const tokenP: Promise<{ accessToken: string } | null> = existing
      ? Promise.resolve({ accessToken: existing })
      : refreshSession()
    tokenP
      .then(async (result) => {
        // Respect a logout that fired WHILE the refresh was in flight — it clears
        // bootstrapPending. Without this guard, setAccessToken/setUser below would
        // silently resurrect the session the user just ended.
        if (!useAuthStore.getState().bootstrapPending) return
        if (!result) {
          // RT cookie expired or missing — logout clears cookie + state.
          store.logout()
          return
        }
        store.setAccessToken(result.accessToken)
        // Re-validate the persisted user against the backend (fresh role /
        // status / profile) — mirrors the explicit-login path in useAuthFlow.
        try {
          const me = (await authApi.whoami()).data.data
          if (!me) throw new Error('whoami returned no user after refresh')
          store.setUser(me)
        } catch (e: unknown) {
          // whoami failing (or returning no user) after a successful refresh
          // means the session is no longer usable — drop it rather than run on
          // a stale user.
          Sentry.captureException(e)
          store.logout()
        }
      })
      .catch((e: unknown) => {
        // F1 — refreshSession is supposed to swallow errors and return null,
        // but a throw before its internal try (or a future bug regressing
        // that contract) was previously an unhandled rejection in the root
        // provider. Treat as session-loss + report to Sentry so the
        // regression surfaces.
        Sentry.captureException(e)
        store.logout()
      })
      .finally(() => {
        const s = useAuthStore.getState()
        s.setRefreshing(false)
        s.setBootstrapPending(false) // bootstrap done — don't re-run
        // SLI: ~1 bootstrap refresh per load for returning users; outcome should
        // be overwhelmingly 'authenticated'. A spike in 'anonymous' = sessions
        // failing to restore (regression / RT-cookie / backend issue).
        track('auth_bootstrap', { outcome: s.sessionStatus })
      })
  }, [hydrated, bootstrapPending])

  // Keep this tab's in-memory AT in sync when ANOTHER tab refreshes (the Web-
  // Lock leader broadcasts the rotated AT). Avoids a redundant refresh here and
  // prevents the reload-race redirect when a sibling tab already restored auth.
  useEffect(() => {
    return subscribeToTokenBroadcast((accessToken) => {
      useAuthStore.getState().setAccessToken(accessToken)
    })
  }, [])

  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            // Never retry a 4xx — they don't get better by repeating. Retrying a
            // 429 (RATE_LIMITED) is actively harmful: the master dashboard fans
            // out 5 queries, and retrying each amplifies a rate-limit blip into a
            // self-sustaining storm (~21 req/s seen in a prod HAR). A cancelled
            // request (axios CanceledError — emitted when the request gate aborts
            // a tokenless authed call) must not retry either; the session is gone.
            // 5xx still gets one retry (transient backend blip).
            retry: (failureCount, error) => {
              if (axios.isCancel(error)) return false
              const status = axios.isAxiosError(error) ? error.response?.status : undefined
              if (status !== undefined && status >= 400 && status < 500) return false
              return failureCount < 1
            },
          },
        },
      })
  )

  // Clear React Query cache on logout to prevent PII leakage on shared devices
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const prevAuth = useRef(isAuthenticated)
  useEffect(() => {
    if (prevAuth.current && !isAuthenticated) {
      queryClient.clear()
    }
    prevAuth.current = isAuthenticated
  }, [isAuthenticated, queryClient])

  // Revalidate once the bootstrap finishes authenticated. An authed query fired
  // during the tokenless bootstrap window is rejected by the axios request-gate
  // with a retryable error; React Query gives it a single retry (~1s), which a
  // slow bootstrap (refresh + whoami) can outlast — leaving the query stale on a
  // page that doesn't remount. Invalidating on the bootstrapPending true→false
  // edge (with a token present) re-fires those queries exactly once.
  const bootstrapPendingForRevalidate = useAuthStore((s) => s.bootstrapPending)
  const prevBootstrapPending = useRef(bootstrapPendingForRevalidate)
  useEffect(() => {
    if (prevBootstrapPending.current && !bootstrapPendingForRevalidate && useAuthStore.getState().accessToken) {
      void queryClient.invalidateQueries()
    }
    prevBootstrapPending.current = bootstrapPendingForRevalidate
  }, [bootstrapPendingForRevalidate, queryClient])

  return (
    <TMAProvider>
      <HostContextProvider value={hostContext}>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
            <Suspense>
              <MotionProvider>
                {isClientHost ? (
                  <ConsentProvider>
                    <ConsentGatedAnalytics gaId={gaId} nonce={nonce}>
                      {children}
                    </ConsentGatedAnalytics>
                  </ConsentProvider>
                ) : (
                  children
                )}
              </MotionProvider>
            </Suspense>
            {isClientHost && <ConsentBanner />}
            <AuthSheetHost />
            <ReacceptanceModal />
            <Toaster richColors position="top-center" />
          </ThemeProvider>
        </QueryClientProvider>
      </HostContextProvider>
    </TMAProvider>
  )
}
