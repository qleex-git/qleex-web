import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useAuthStore } from '@/stores/auth'
import { useConsentStore } from '@/stores/consent'

vi.mock('@/lib/consent-api', () => ({
  consentApi: {
    getPublic: vi.fn().mockResolvedValue({ data: { data: null } }),
    getAuth: vi.fn().mockResolvedValue({ data: { data: null } }),
    presetPublic: vi.fn().mockResolvedValue({ data: { data: null } }),
    presetAuth: vi.fn().mockResolvedValue({ data: { data: null } }),
    updatePublic: vi.fn().mockResolvedValue({ data: { data: null } }),
    updateAuth: vi.fn().mockResolvedValue({ data: { data: null } }),
  },
}))

// Import after mock
const { consentApi } = await import('@/lib/consent-api')
const { syncConsentFromBackend, writePreset, writeUpdate } = await import('../consent-sync')

describe('consent-sync', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({ user: null, accessToken: null, refreshToken: null, hydrated: false, isAuthenticated: false })
    useConsentStore.setState({
      functional: 'UNDECIDED', analytics: 'UNDECIDED', analyticsMode: 'OFF',
      marketing: 'UNDECIDED', consentVersion: 0, policyVersion: 1, hydrated: false, syncing: false,
    })
  })

  it('syncConsentFromBackend uses auth endpoint when authenticated', async () => {
    useAuthStore.setState({ user: { id: '1', role: 'CLIENT' } as never, accessToken: 'tok', isAuthenticated: true })
    await syncConsentFromBackend()
    expect(consentApi.getAuth).toHaveBeenCalled()
    expect(consentApi.getPublic).not.toHaveBeenCalled()
  })

  it('syncConsentFromBackend uses public endpoint when not authenticated', async () => {
    await syncConsentFromBackend()
    expect(consentApi.getPublic).toHaveBeenCalled()
    expect(consentApi.getAuth).not.toHaveBeenCalled()
  })

  it('writePreset updates store immediately (optimistic)', async () => {
    await writePreset('ACCEPT_ALL')
    const state = useConsentStore.getState()
    expect(state.functional).toBe('GRANTED')
    expect(state.analytics).toBe('GRANTED')
    expect(state.analyticsMode).toBe('FULL')
    expect(state.marketing).toBe('GRANTED')
  })

  it('writePreset calls public endpoint when anonymous', async () => {
    await writePreset('REJECT_NON_ESSENTIAL')
    expect(consentApi.presetPublic).toHaveBeenCalledWith('REJECT_NON_ESSENTIAL')
  })

  it('writePreset calls auth endpoint when authenticated', async () => {
    useAuthStore.setState({ user: { id: '1', role: 'CLIENT' } as never, accessToken: 'tok', isAuthenticated: true })
    await writePreset('ACCEPT_ALL')
    expect(consentApi.presetAuth).toHaveBeenCalledWith('ACCEPT_ALL')
  })

  it('writeUpdate updates store immediately (optimistic)', async () => {
    await writeUpdate({ functional: 'GRANTED' })
    expect(useConsentStore.getState().functional).toBe('GRANTED')
  })

  it('write failure does not rollback local state', async () => {
    vi.mocked(consentApi.presetPublic).mockRejectedValue(new Error('Network error'))
    await writePreset('ACCEPT_ALL')
    // Store still has optimistic state
    expect(useConsentStore.getState().functional).toBe('GRANTED')
  })
})
