'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { track, initAnalytics } from '@/lib/analytics'
import { initWebVitals } from '@/lib/web-vitals'

export function AnalyticsProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const initialized = useRef(false)

  useEffect(() => {
    if (!initialized.current) {
      initAnalytics()
      initWebVitals()
      initialized.current = true
    }
  }, [])

  useEffect(() => {
    track('page_view', { path: pathname })
  }, [pathname])

  return <>{children}</>
}
