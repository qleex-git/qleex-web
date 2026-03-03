import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { PullToRefreshWrapper } from '../PullToRefreshWrapper'

// Mock pull-to-refresh hook with controllable state
let mockState = { pulling: false, pullDistance: 0, refreshing: false, armed: false }
vi.mock('@/hooks/usePullToRefresh', () => ({
  usePullToRefresh: () => mockState,
}))
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

describe('PullToRefreshWrapper', () => {
  const onRefresh = vi.fn().mockResolvedValue(undefined)

  beforeEach(() => {
    mockState = { pulling: false, pullDistance: 0, refreshing: false, armed: false }
  })

  it('renders children', () => {
    render(
      <PullToRefreshWrapper onRefresh={onRefresh} page="test">
        <p>Content</p>
      </PullToRefreshWrapper>,
    )
    expect(screen.getByText('Content')).toBeInTheDocument()
  })

  it('label hidden when pullDistance=0', () => {
    render(
      <PullToRefreshWrapper onRefresh={onRefresh} page="test">
        <p>Content</p>
      </PullToRefreshWrapper>,
    )
    const indicator = screen.getByTestId('pull-to-refresh')
    expect(indicator.style.height).toBe('0px')
  })

  it('shows "Потяните для обновления" when pulling', () => {
    mockState = { pulling: true, pullDistance: 40, refreshing: false, armed: false }

    render(
      <PullToRefreshWrapper onRefresh={onRefresh} page="test">
        <p>Content</p>
      </PullToRefreshWrapper>,
    )

    expect(screen.getByTestId('pull-label').textContent).toBe(
      'Потяните для обновления',
    )
  })

  it('shows spinner when refreshing', () => {
    mockState = { pulling: false, pullDistance: 80, refreshing: true, armed: false }

    render(
      <PullToRefreshWrapper onRefresh={onRefresh} page="test">
        <p>Content</p>
      </PullToRefreshWrapper>,
    )

    expect(screen.getByTestId('pull-spinner')).toBeInTheDocument()
    expect(screen.getByTestId('pull-label').textContent).toBe('Обновление…')
  })

  it('has overscroll-behavior-y: contain', () => {
    render(
      <PullToRefreshWrapper onRefresh={onRefresh} page="test">
        <p>Content</p>
      </PullToRefreshWrapper>,
    )
    const container = screen.getByTestId('pull-container')
    expect(container.style.overscrollBehaviorY).toBe('contain')
  })

  it('shows "Отпустите для обновления" when armed', () => {
    mockState = { pulling: true, pullDistance: 90, refreshing: false, armed: true }

    render(
      <PullToRefreshWrapper onRefresh={onRefresh} page="test">
        <p>Content</p>
      </PullToRefreshWrapper>,
    )

    expect(screen.getByTestId('pull-label').textContent).toBe(
      'Отпустите для обновления',
    )
  })
})
