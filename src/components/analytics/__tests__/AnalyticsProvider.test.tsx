import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('next/navigation', () => ({
  usePathname: vi.fn(() => '/test-path'),
}))

vi.mock('@/lib/analytics', () => ({
  initAnalytics: vi.fn(),
  track: vi.fn(),
}))

import { AnalyticsProvider } from '../AnalyticsProvider'
import { initAnalytics, track } from '@/lib/analytics'
import { usePathname } from 'next/navigation'

const mockInitAnalytics = vi.mocked(initAnalytics)
const mockTrack = vi.mocked(track)
const mockUsePathname = vi.mocked(usePathname)

beforeEach(() => vi.clearAllMocks())

describe('AnalyticsProvider', () => {
  it('renders children', () => {
    render(
      <AnalyticsProvider>
        <div>child content</div>
      </AnalyticsProvider>,
    )
    expect(screen.getByText('child content')).toBeInTheDocument()
  })

  it('calls initAnalytics once on mount', () => {
    render(
      <AnalyticsProvider>
        <div />
      </AnalyticsProvider>,
    )
    expect(mockInitAnalytics).toHaveBeenCalledTimes(1)
  })

  it('tracks page_view with current pathname', () => {
    mockUsePathname.mockReturnValue('/masters')
    render(
      <AnalyticsProvider>
        <div />
      </AnalyticsProvider>,
    )
    expect(mockTrack).toHaveBeenCalledWith('page_view', { path: '/masters' })
  })
})
