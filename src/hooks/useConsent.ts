import { useMemo } from 'react'
import { useConsentStore } from '@/stores/consent'
import { writePreset, writeUpdate } from '@/lib/consent-sync'
import type { GlobalConsentState, UpdateConsentDto } from '@/types/consent'

/**
 * Thin selectors + intent delegation. No reconciliation.
 * Background sync is owned by ConsentProvider.
 */
export function useConsent() {
  const functional = useConsentStore((s) => s.functional)
  const analytics = useConsentStore((s) => s.analytics)
  const analyticsMode = useConsentStore((s) => s.analyticsMode)
  const marketing = useConsentStore((s) => s.marketing)
  const consentVersion = useConsentStore((s) => s.consentVersion)
  const policyVersion = useConsentStore((s) => s.policyVersion)
  const syncing = useConsentStore((s) => s.syncing)

  const globalState = useMemo((): GlobalConsentState => {
    if (functional === 'UNDECIDED' && analytics === 'UNDECIDED' && marketing === 'UNDECIDED') {
      return 'NO_DECISION'
    }
    if (consentVersion < policyVersion) return 'OUTDATED'
    return 'DECIDED'
  }, [functional, analytics, marketing, consentVersion, policyVersion])

  return {
    globalState,
    showBanner: globalState !== 'DECIDED',
    functional: functional === 'GRANTED',
    analytics: analytics === 'GRANTED',
    analyticsMode,
    marketing: marketing === 'GRANTED',
    syncing,
    canTrack: analytics === 'GRANTED',

    acceptAll: () => writePreset('ACCEPT_ALL'),
    rejectNonEssential: () => writePreset('REJECT_NON_ESSENTIAL'),
    reducedStatsOnly: () => writePreset('REDUCED_STATS_ONLY'),
    updateCategory: (dto: UpdateConsentDto) => writeUpdate(dto),
  }
}
