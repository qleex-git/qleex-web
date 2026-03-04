'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { track, initAnalytics } from '@/lib/analytics'
import { initWebVitals } from '@/lib/web-vitals'
import { useHostContext } from '@/hooks/useHostContext'

export function AnalyticsProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const hostContext = useHostContext()
  const initialized = useRef(false)

  useEffect(() => {
    if (!initialized.current) {
      initAnalytics()
      initWebVitals()
      initialized.current = true
    }
  }, [])

  useEffect(() => {
    if (typeof window.gtag === 'function') {
      window.gtag('set', 'user_properties', { host_context: hostContext })
    }
  }, [hostContext])

  useEffect(() => {
    track('page_view', { path: pathname, host_context: hostContext })
  }, [pathname, hostContext])

  return <>{children}</>
}
