import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render } from '@testing-library/react'
import { useConsentStore } from '@/stores/consent'

vi.mock('@/lib/analytics', () => ({
  initAnalytics: vi.fn(),
  track: vi.fn(),
}))
vi.mock('@/lib/web-vitals', () => ({
  initWebVitals: vi.fn(),
}))
vi.mock('@/lib/marketing-sinks', () => ({
  MARKETING_SINKS: [{ id: 'ga4', load: vi.fn(), unload: vi.fn(), trackConversion: vi.fn(), isLoaded: () => false }],
}))
vi.mock('@/hooks/useHostContext', () => ({
  useHostContext: () => 'dev',
  HostContextProvider: ({ children }: { children: React.ReactNode }) => children,
}))
vi.mock('next/navigation', () => ({
  usePathname: () => '/test',
}))

const { initAnalytics } = await import('@/lib/analytics')
const { initWebVitals } = await import('@/lib/web-vitals')
const { MARKETING_SINKS } = await import('@/lib/marketing-sinks')
const { ConsentGatedAnalytics } = await import('../ConsentGatedAnalytics')

describe('ConsentGatedAnalytics', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useConsentStore.setState({
      functional: 'UNDECIDED', analytics: 'UNDECIDED', analyticsMode: 'OFF',
      marketing: 'UNDECIDED', consentVersion: 0, policyVersion: 1, hydrated: true, syncing: false,
    })
  })

  it('initializes analytics runtime once when analytics GRANTED', () => {
    useConsentStore.setState({ analytics: 'GRANTED', analyticsMode: 'FULL' })
    render(<ConsentGatedAnalytics><div /></ConsentGatedAnalytics>)
    expect(initAnalytics).toHaveBeenCalledTimes(1)
    expect(initWebVitals).toHaveBeenCalledTimes(1)
  })

  it('does not initialize when analytics DENIED', () => {
    render(<ConsentGatedAnalytics><div /></ConsentGatedAnalytics>)
    expect(initAnalytics).not.toHaveBeenCalled()
    expect(initWebVitals).not.toHaveBeenCalled()
  })

  it('loads marketing sinks when marketing GRANTED', () => {
    useConsentStore.setState({ marketing: 'GRANTED' })
    render(<ConsentGatedAnalytics gaId="G-TEST"><div /></ConsentGatedAnalytics>)
    expect(MARKETING_SINKS[0]!.load).toHaveBeenCalledWith({ gaId: 'G-TEST', nonce: undefined })
  })

  it('unloads marketing sinks when marketing not GRANTED', () => {
    useConsentStore.setState({ marketing: 'DENIED' })
    render(<ConsentGatedAnalytics gaId="G-TEST"><div /></ConsentGatedAnalytics>)
    expect(MARKETING_SINKS[0]!.unload).toHaveBeenCalled()
  })

  it('renders children', () => {
    const { getByText } = render(
      <ConsentGatedAnalytics><span>child</span></ConsentGatedAnalytics>,
    )
    expect(getByText('child')).toBeInTheDocument()
  })
})
