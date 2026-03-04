import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('next/navigation', () => ({
  usePathname: vi.fn(() => '/test-path'),
}))

vi.mock('@/lib/analytics', () => ({
  initAnalytics: vi.fn(),
  track: vi.fn(),
}))

vi.mock('@/hooks/useHostContext', () => ({
  useHostContext: vi.fn(() => 'client'),
}))

import { AnalyticsProvider } from '../AnalyticsProvider'
import { initAnalytics, track } from '@/lib/analytics'
import { usePathname } from 'next/navigation'
import { useHostContext } from '@/hooks/useHostContext'

const mockInitAnalytics = vi.mocked(initAnalytics)
const mockTrack = vi.mocked(track)
const mockUsePathname = vi.mocked(usePathname)
const mockUseHostContext = vi.mocked(useHostContext)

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
    expect(mockTrack).toHaveBeenCalledWith('page_view', { path: '/masters', host_context: 'client' })
  })

  it('tracks page_view with master host_context', () => {
    mockUseHostContext.mockReturnValue('master')
    mockUsePathname.mockReturnValue('/dashboard')
    render(
      <AnalyticsProvider>
        <div />
      </AnalyticsProvider>,
    )
    expect(mockTrack).toHaveBeenCalledWith('page_view', { path: '/dashboard', host_context: 'master' })
  })

  it('tracks page_view with admin host_context', () => {
    mockUseHostContext.mockReturnValue('admin')
    mockUsePathname.mockReturnValue('/dashboard')
    render(
      <AnalyticsProvider>
        <div />
      </AnalyticsProvider>,
    )
    expect(mockTrack).toHaveBeenCalledWith('page_view', { path: '/dashboard', host_context: 'admin' })
  })
})
