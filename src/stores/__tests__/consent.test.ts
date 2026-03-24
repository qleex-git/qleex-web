import { describe, it, expect, beforeEach } from 'vitest'
import { useConsentStore } from '../consent'

describe('useConsentStore', () => {
  beforeEach(() => {
    useConsentStore.setState({
      functional: 'UNDECIDED',
      analytics: 'UNDECIDED',
      analyticsMode: 'OFF',
      marketing: 'UNDECIDED',
      consentVersion: 0,
      policyVersion: 1,
      hydrated: false,
      syncing: false,
    })
    localStorage.clear()
  })

  it('initial state is all UNDECIDED', () => {
    const state = useConsentStore.getState()
    expect(state.functional).toBe('UNDECIDED')
    expect(state.analytics).toBe('UNDECIDED')
    expect(state.analyticsMode).toBe('OFF')
    expect(state.marketing).toBe('UNDECIDED')
    expect(state.consentVersion).toBe(0)
  })

  it('applyPreset ACCEPT_ALL sets all GRANTED + FULL', () => {
    useConsentStore.getState().applyPreset('ACCEPT_ALL')
    const state = useConsentStore.getState()
    expect(state.functional).toBe('GRANTED')
    expect(state.analytics).toBe('GRANTED')
    expect(state.analyticsMode).toBe('FULL')
    expect(state.marketing).toBe('GRANTED')
  })

  it('applyPreset REJECT_NON_ESSENTIAL sets all DENIED + OFF', () => {
    useConsentStore.getState().applyPreset('REJECT_NON_ESSENTIAL')
    const state = useConsentStore.getState()
    expect(state.functional).toBe('DENIED')
    expect(state.analytics).toBe('DENIED')
    expect(state.analyticsMode).toBe('OFF')
    expect(state.marketing).toBe('DENIED')
  })

  it('applyPreset REDUCED_STATS_ONLY sets analytics GRANTED + REDUCED', () => {
    useConsentStore.getState().applyPreset('REDUCED_STATS_ONLY')
    const state = useConsentStore.getState()
    expect(state.functional).toBe('DENIED')
    expect(state.analytics).toBe('GRANTED')
    expect(state.analyticsMode).toBe('REDUCED')
    expect(state.marketing).toBe('DENIED')
  })

  it('normalization: analytics=DENIED forces mode=OFF', () => {
    useConsentStore.getState().setPreferences({ analytics: 'DENIED', analyticsMode: 'FULL' })
    expect(useConsentStore.getState().analyticsMode).toBe('OFF')
  })

  it('normalization: mode-only update while analytics denied forces OFF', () => {
    useConsentStore.getState().setPreferences({ analytics: 'DENIED' })
    useConsentStore.getState().setPreferences({ analyticsMode: 'REDUCED' })
    expect(useConsentStore.getState().analyticsMode).toBe('OFF')
  })

  it('syncFromBackend overwrites local state', () => {
    useConsentStore.getState().applyPreset('ACCEPT_ALL')

    useConsentStore.getState().syncFromBackend({
      functional: 'DENIED',
      analytics: 'DENIED',
      analyticsMode: 'OFF',
      marketing: 'DENIED',
      consentVersion: 2,
      currentPolicyVersion: 2,
      isOutdated: false,
      updatedAt: new Date().toISOString(),
    })

    const state = useConsentStore.getState()
    expect(state.functional).toBe('DENIED')
    expect(state.consentVersion).toBe(2)
    expect(state.policyVersion).toBe(2)
  })

  it('reset clears to UNDECIDED', () => {
    useConsentStore.getState().applyPreset('ACCEPT_ALL')
    useConsentStore.getState().reset()
    const state = useConsentStore.getState()
    expect(state.functional).toBe('UNDECIDED')
    expect(state.analytics).toBe('UNDECIDED')
    expect(state.analyticsMode).toBe('OFF')
  })

  it('partial update preserves unrelated fields', () => {
    useConsentStore.getState().applyPreset('ACCEPT_ALL')
    useConsentStore.getState().setPreferences({ marketing: 'DENIED' })
    const state = useConsentStore.getState()
    expect(state.functional).toBe('GRANTED') // unchanged
    expect(state.analytics).toBe('GRANTED') // unchanged
    expect(state.marketing).toBe('DENIED') // changed
  })

  it('policyVersion overwrite from backend', () => {
    expect(useConsentStore.getState().policyVersion).toBe(1)

    useConsentStore.getState().syncFromBackend({
      functional: 'UNDECIDED',
      analytics: 'UNDECIDED',
      analyticsMode: 'OFF',
      marketing: 'UNDECIDED',
      consentVersion: 0,
      currentPolicyVersion: 3,
      isOutdated: true,
      updatedAt: new Date().toISOString(),
    })

    expect(useConsentStore.getState().policyVersion).toBe(3)
  })
})
