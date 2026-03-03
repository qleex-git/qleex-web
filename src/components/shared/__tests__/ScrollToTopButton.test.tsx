import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { ScrollToTopButton } from '../ScrollToTopButton'

let mockIsDesktop = false
vi.mock('@/hooks/useMediaQuery', () => ({
  useMediaQuery: () => mockIsDesktop,
}))
vi.mock('@/components/shared/MotionProvider', () => ({
  useMotion: () => ({ motionOK: true, reduced: false, slowConnection: false }),
}))
vi.mock('@/lib/haptics', () => ({ hapticTap: vi.fn() }))
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))

function mockRaf() {
  const orig = window.requestAnimationFrame
  window.requestAnimationFrame = (cb: FrameRequestCallback) => { cb(0); return 0 }
  return () => { window.requestAnimationFrame = orig }
}

function triggerScroll(scrollY: number) {
  Object.defineProperty(window, 'scrollY', { value: scrollY, writable: true, configurable: true })
  act(() => { window.dispatchEvent(new Event('scroll')) })
}

describe('ScrollToTopButton', () => {
  let restoreRaf: () => void

  beforeEach(() => {
    mockIsDesktop = false
    Object.defineProperty(window, 'innerHeight', { value: 800, writable: true, configurable: true })
    Object.defineProperty(document.documentElement, 'scrollHeight', { value: 3000, writable: true, configurable: true })
    Object.defineProperty(window, 'scrollY', { value: 0, writable: true, configurable: true })
    window.scrollTo = vi.fn()
    restoreRaf = mockRaf()
  })

  afterEach(() => {
    restoreRaf()
  })

  it('not visible initially', () => {
    render(<ScrollToTopButton page="test" />)
    expect(screen.queryByTestId('scroll-to-top')).toBeNull()
  })

  it('appears after scroll past threshold', () => {
    render(<ScrollToTopButton page="test" />)
    triggerScroll(1500)
    expect(screen.getByTestId('scroll-to-top')).toBeInTheDocument()
  })

  it('scrolls to top on click', async () => {
    const user = userEvent.setup()
    render(<ScrollToTopButton page="test" />)
    triggerScroll(1500)

    const btn = screen.getByTestId('scroll-to-top')
    await user.click(btn)
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })
  })

  it('hidden on desktop', () => {
    mockIsDesktop = true
    render(<ScrollToTopButton page="test" />)
    triggerScroll(1500)
    expect(screen.queryByTestId('scroll-to-top')).toBeNull()
  })

  it('not shown when page too short', () => {
    Object.defineProperty(document.documentElement, 'scrollHeight', { value: 1000, writable: true, configurable: true })
    render(<ScrollToTopButton page="test" />)
    triggerScroll(1500)
    expect(screen.queryByTestId('scroll-to-top')).toBeNull()
  })
})
