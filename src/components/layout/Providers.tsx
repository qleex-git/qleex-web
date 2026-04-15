'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from 'next-themes'
import { Toaster } from '@/components/ui/sonner'
import { ConsentProvider } from '@/components/consent/ConsentProvider'
import { ConsentGatedAnalytics } from '@/components/consent/ConsentGatedAnalytics'
import { ConsentBanner } from '@/components/consent/ConsentBanner'
import { MotionProvider } from '@/components/shared/MotionProvider'
import { AuthSheetHost } from '@/components/auth/AuthSheetHost'
import { HostContextProvider } from '@/hooks/useHostContext'
import { TMAProvider } from '@/hooks/useTelegramApp'
import { registerServiceWorker } from '@/lib/sw-register'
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
            <Toaster richColors position="top-center" />
          </ThemeProvider>
        </QueryClientProvider>
      </HostContextProvider>
    </TMAProvider>
  )
}
