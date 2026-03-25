import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { useConsentStore } from '@/stores/consent'
import { ConsentGate } from '../ConsentGate'

vi.mock('@/lib/consent-sync', () => ({
  writePreset: vi.fn(),
  writeUpdate: vi.fn(),
  syncConsentFromBackend: vi.fn(),
}))

describe('ConsentGate', () => {
  beforeEach(() => {
    useConsentStore.setState({
      functional: 'UNDECIDED', analytics: 'UNDECIDED', analyticsMode: 'OFF',
      marketing: 'UNDECIDED', consentVersion: 0, policyVersion: 1, hydrated: true, syncing: false,
    })
  })

  it('renders children when GRANTED', () => {
    useConsentStore.setState({ analytics: 'GRANTED' })
    render(
      <ConsentGate category="ANALYTICS">
        <span>analytics content</span>
      </ConsentGate>,
    )
    expect(screen.getByText('analytics content')).toBeInTheDocument()
  })

  it('renders fallback when DENIED', () => {
    useConsentStore.setState({ analytics: 'DENIED' })
    render(
      <ConsentGate category="ANALYTICS" fallback={<span>blocked</span>}>
        <span>analytics content</span>
      </ConsentGate>,
    )
    expect(screen.queryByText('analytics content')).not.toBeInTheDocument()
    expect(screen.getByText('blocked')).toBeInTheDocument()
  })
})
