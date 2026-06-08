'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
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

  useEffect(() => { registerServiceWorker() }, [])

  // Silent refresh: on page load, if user is persisted but no AT in memory,
  // exchange the HttpOnly RT cookie for a fresh access token.
  //
  // `refreshing` is set for the whole bootstrap (refresh + whoami) so the
  // `useRequireAuth` guard waits instead of bouncing to login before the AT is
  // restored — the reload race that logged users out on F5.
  const hydrated = useAuthStore((s) => s.hydrated)
  const hasUser = useAuthStore((s) => !!s.user)
  const hasToken = useAuthStore((s) => !!s.accessToken)
  const refreshedRef = useRef(false)
  useEffect(() => {
    if (!hydrated || !hasUser || hasToken || refreshedRef.current) return
    refreshedRef.current = true
    const store = useAuthStore.getState()
    store.setRefreshing(true)
    refreshSession()
      .then(async (result) => {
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
        useAuthStore.getState().setRefreshing(false)
        // SLI: ~1 bootstrap refresh per load for returning users; outcome should
        // be overwhelmingly 'authenticated'. A spike in 'anonymous' = sessions
        // failing to restore (regression / RT-cookie / backend issue).
        track('auth_bootstrap', { outcome: useAuthStore.getState().sessionStatus })
      })
  }, [hydrated, hasUser, hasToken])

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
            retry: 1,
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
