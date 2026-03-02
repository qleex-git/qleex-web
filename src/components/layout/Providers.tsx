'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from 'next-themes'
import { Toaster } from '@/components/ui/sonner'
import { AnalyticsProvider } from '@/components/analytics/AnalyticsProvider'
import { MotionProvider } from '@/components/shared/MotionProvider'
import { registerServiceWorker } from '@/lib/sw-register'
import { Suspense, useEffect, useState } from 'react'

export function Providers({ children }: { children: React.ReactNode }) {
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
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
        <Suspense>
          <MotionProvider>
            <AnalyticsProvider>
              {children}
            </AnalyticsProvider>
          </MotionProvider>
        </Suspense>
        <Toaster richColors position="top-center" />
      </ThemeProvider>
    </QueryClientProvider>
  )
}
