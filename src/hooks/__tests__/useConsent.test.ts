import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useConsent } from '../useConsent'
import { useConsentStore } from '@/stores/consent'

describe('useConsent', () => {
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
  })

  it('globalState is NO_DECISION when all UNDECIDED', () => {
    const { result } = renderHook(() => useConsent())
    expect(result.current.globalState).toBe('NO_DECISION')
    expect(result.current.showBanner).toBe(true)
  })

  it('globalState is DECIDED when at least one decided + version matches', () => {
    useConsentStore.setState({ functional: 'GRANTED', consentVersion: 1, policyVersion: 1 })
    const { result } = renderHook(() => useConsent())
    expect(result.current.globalState).toBe('DECIDED')
    expect(result.current.showBanner).toBe(false)
  })

  it('globalState is OUTDATED when version < policyVersion', () => {
    useConsentStore.setState({ functional: 'GRANTED', consentVersion: 1, policyVersion: 2 })
    const { result } = renderHook(() => useConsent())
    expect(result.current.globalState).toBe('OUTDATED')
    expect(result.current.showBanner).toBe(true)
  })

  it('canTrack true only when analytics GRANTED', () => {
    useConsentStore.setState({ analytics: 'DENIED' })
    const { result: r1 } = renderHook(() => useConsent())
    expect(r1.current.canTrack).toBe(false)

    useConsentStore.setState({ analytics: 'GRANTED' })
    const { result: r2 } = renderHook(() => useConsent())
    expect(r2.current.canTrack).toBe(true)
  })

  it('marketing derived correctly', () => {
    useConsentStore.setState({ marketing: 'GRANTED' })
    const { result } = renderHook(() => useConsent())
    expect(result.current.marketing).toBe(true)
  })
})
