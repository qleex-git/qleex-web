'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from 'next-themes'
import { Toaster } from '@/components/ui/sonner'
import { ConsentProvider } from '@/components/consent/ConsentProvider'
import { ConsentGatedAnalytics } from '@/components/consent/ConsentGatedAnalytics'
import { ConsentBanner } from '@/components/consent/ConsentBanner'
import { ConsentPreferencesSheet } from '@/components/consent/ConsentPreferencesSheet'
import { MotionProvider } from '@/components/shared/MotionProvider'
import { HostContextProvider } from '@/hooks/useHostContext'
import { TMAProvider } from '@/hooks/useTelegramApp'
import { registerServiceWorker } from '@/lib/sw-register'
import { Suspense, useEffect, useState } from 'react'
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

  return (
    <TMAProvider>
      <HostContextProvider value={hostContext}>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
            <Suspense>
              <MotionProvider>
                <ConsentProvider>
                  <ConsentGatedAnalytics gaId={gaId} nonce={nonce}>
                    {children}
                  </ConsentGatedAnalytics>
                </ConsentProvider>
              </MotionProvider>
            </Suspense>
            <ConsentPreferencesSheet />
            <ConsentBanner />
            <Toaster richColors position="top-center" />
          </ThemeProvider>
        </QueryClientProvider>
      </HostContextProvider>
    </TMAProvider>
  )
}
