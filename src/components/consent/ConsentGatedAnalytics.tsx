'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { track, initAnalytics } from '@/lib/analytics'
import { initWebVitals } from '@/lib/web-vitals'
import { useConsentStore } from '@/stores/consent'
import { useHostContext } from '@/hooks/useHostContext'
import { MARKETING_SINKS } from '@/lib/marketing-sinks'

interface Props {
  children: React.ReactNode
  gaId?: string
  nonce?: string
}

export function ConsentGatedAnalytics({ children, gaId, nonce }: Props) {
  const analytics = useConsentStore((s) => s.analytics)
  const marketing = useConsentStore((s) => s.marketing)
  const pathname = usePathname()
  const hostContext = useHostContext()
  const analyticsInitRef = useRef(false)

  // Effect 1 — Analytics runtime (once, when analytics first becomes GRANTED)
  useEffect(() => {
    if (analytics === 'GRANTED' && !analyticsInitRef.current) {
      initAnalytics()
      initWebVitals()
      analyticsInitRef.current = true
    }
  }, [analytics])

  // Effect 2 — Page-view tracking (on pathname change, only if analytics GRANTED)
  useEffect(() => {
    if (analytics === 'GRANTED') {
      track('page_view', { path: pathname, host_context: hostContext })
    }
  }, [pathname, analytics, hostContext])

  // Effect 3 — Marketing sink lifecycle (on marketing change)
  useEffect(() => {
    if (marketing === 'GRANTED' && gaId) {
      MARKETING_SINKS.forEach((s) => s.load({ gaId, nonce }))

      if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
        window.gtag('set', 'user_properties', { host_context: hostContext })
      }
    } else {
      MARKETING_SINKS.forEach((s) => s.unload())
    }
  }, [marketing, gaId, nonce, hostContext])

  return <>{children}</>
}
