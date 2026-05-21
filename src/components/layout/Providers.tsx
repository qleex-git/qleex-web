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
import { HostContextProvider } from '@/hooks/useHostContext'
import { TMAProvider } from '@/hooks/useTelegramApp'
import { registerServiceWorker } from '@/lib/sw-register'
import { refreshSession } from '@/lib/auth-session'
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
  const hydrated = useAuthStore((s) => s.hydrated)
  const hasUser = useAuthStore((s) => !!s.user)
  const hasToken = useAuthStore((s) => !!s.accessToken)
  const refreshedRef = useRef(false)
  useEffect(() => {
    if (!hydrated || !hasUser || hasToken || refreshedRef.current) return
    refreshedRef.current = true
    refreshSession()
      .then((result) => {
        if (result) {
          useAuthStore.getState().setAccessToken(result.accessToken)
        } else {
          // RT cookie expired or missing — logout clears cookie + state
          useAuthStore.getState().logout()
        }
      })
      .catch((e: unknown) => {
        // F1 — refreshSession is supposed to swallow errors and return null,
        // but a throw before its internal try (or a future bug regressing
        // that contract) was previously an unhandled rejection in the root
        // provider. Treat as session-loss + report to Sentry so the
        // regression surfaces.
        Sentry.captureException(e)
        useAuthStore.getState().logout()
      })
  }, [hydrated, hasUser, hasToken])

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
