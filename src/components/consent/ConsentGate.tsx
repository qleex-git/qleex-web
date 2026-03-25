'use client'

import { useConsent } from '@/hooks/useConsent'
import type { ReactNode } from 'react'

interface ConsentGateProps {
  category: 'FUNCTIONAL' | 'ANALYTICS' | 'MARKETING'
  fallback?: ReactNode
  children: ReactNode
}

export function ConsentGate({ category, fallback = null, children }: ConsentGateProps) {
  const consent = useConsent()
  const map = {
    FUNCTIONAL: consent.functional,
    ANALYTICS: consent.analytics,
    MARKETING: consent.marketing,
  }
  return map[category] ? <>{children}</> : <>{fallback}</>
}
