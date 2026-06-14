'use client'

import { CrossDomainLink } from '@/components/shared/CrossDomainLink'
import { track } from '@/lib/analytics'

/**
 * Conversion CTA for the public /business landing → master cabinet signup.
 *
 * The landing itself is a server component (so it can export metadata + emit
 * JSON-LD), but the cross-domain CTA needs a client `onClick` to fire the
 * funnel event. A server component can't pass an inline handler to a client
 * component, so this thin wrapper owns both the CrossDomainLink and the track
 * call. `place` distinguishes the hero vs final-CTA click in analytics.
 */
export function BusinessCtaButton({
  place,
  className,
  children,
}: {
  place: 'hero' | 'final'
  className?: string
  children: React.ReactNode
}) {
  return (
    <CrossDomainLink
      targetCtx="master"
      path="/auth"
      className={className}
      onClick={() => track('business_cta_clicked', { place })}
    >
      {children}
    </CrossDomainLink>
  )
}
