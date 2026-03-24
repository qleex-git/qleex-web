export type ConsentDecision = 'UNDECIDED' | 'GRANTED' | 'DENIED'
export type AnalyticsConsentMode = 'OFF' | 'REDUCED' | 'FULL'
export type ConsentPreset = 'ACCEPT_ALL' | 'REJECT_NON_ESSENTIAL' | 'REDUCED_STATS_ONLY'
export type GlobalConsentState = 'NO_DECISION' | 'DECIDED' | 'OUTDATED'

export interface ConsentPreferencesDto {
  functional: ConsentDecision
  analytics: ConsentDecision
  analyticsMode: AnalyticsConsentMode
  marketing: ConsentDecision
  consentVersion: number
  currentPolicyVersion: number
  isOutdated: boolean
  updatedAt: string
}

export interface UpdateConsentDto {
  functional?: ConsentDecision
  analytics?: ConsentDecision
  analyticsMode?: AnalyticsConsentMode
  marketing?: ConsentDecision
}
