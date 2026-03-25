import { describe, it, expect, beforeEach } from 'vitest'
import { useConsentUiStore } from '../consent-ui'

describe('useConsentUiStore', () => {
  beforeEach(() => {
    useConsentUiStore.setState({ preferencesOpen: false })
  })

  it('openPreferences sets preferencesOpen to true', () => {
    useConsentUiStore.getState().openPreferences()
    expect(useConsentUiStore.getState().preferencesOpen).toBe(true)
  })

  it('closePreferences sets preferencesOpen to false', () => {
    useConsentUiStore.getState().openPreferences()
    useConsentUiStore.getState().closePreferences()
    expect(useConsentUiStore.getState().preferencesOpen).toBe(false)
  })
})
