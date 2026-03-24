import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render } from '@testing-library/react'
import { useAuthStore } from '@/stores/auth'
import { useConsentStore } from '@/stores/consent'
import { ConsentProvider } from '../ConsentProvider'

vi.mock('@/lib/consent-sync', () => ({
  syncConsentFromBackend: vi.fn().mockResolvedValue(undefined),
}))

const { syncConsentFromBackend } = await import('@/lib/consent-sync')

describe('ConsentProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({
      user: null, accessToken: null, refreshToken: null,
      hydrated: true, isAuthenticated: false,
    })
    useConsentStore.setState({
      functional: 'UNDECIDED', analytics: 'UNDECIDED', analyticsMode: 'OFF',
      marketing: 'UNDECIDED', consentVersion: 0, policyVersion: 1,
      hydrated: false, syncing: false,
    })
  })

  it('syncs from backend on mount when authenticated', async () => {
    useAuthStore.setState({
      user: { id: '1', role: 'CLIENT' } as never,
      hydrated: true, isAuthenticated: true,
    })

    render(
      <ConsentProvider>
        <div>child</div>
      </ConsentProvider>,
    )

    // Wait for async effect
    await vi.waitFor(() => {
      expect(syncConsentFromBackend).toHaveBeenCalled()
    })
  })

  it('does not sync when not authenticated', () => {
    render(
      <ConsentProvider>
        <div>child</div>
      </ConsentProvider>,
    )

    expect(syncConsentFromBackend).not.toHaveBeenCalled()
  })

  it('re-syncs on login (auth change)', async () => {
    const { rerender } = render(
      <ConsentProvider>
        <div>child</div>
      </ConsentProvider>,
    )

    expect(syncConsentFromBackend).not.toHaveBeenCalled()

    // Simulate login
    useAuthStore.setState({
      user: { id: '1', role: 'CLIENT' } as never,
      hydrated: true, isAuthenticated: true,
    })

    rerender(
      <ConsentProvider>
        <div>child</div>
      </ConsentProvider>,
    )

    await vi.waitFor(() => {
      expect(syncConsentFromBackend).toHaveBeenCalled()
    })
  })

  it('renders children', () => {
    const { getByText } = render(
      <ConsentProvider>
        <span>test child</span>
      </ConsentProvider>,
    )

    expect(getByText('test child')).toBeInTheDocument()
  })
})
