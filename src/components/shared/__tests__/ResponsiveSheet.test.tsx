import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { ResponsiveSheet } from '../ResponsiveSheet'

vi.mock('@/lib/analytics', () => ({
  track: vi.fn(),
}))

vi.mock('@/lib/focus', () => ({
  restoreFocus: vi.fn(),
}))

// Mock useMediaQuery to control desktop/mobile
let isDesktopMock = false
vi.mock('@/hooks/useMediaQuery', () => ({
  useMediaQuery: () => isDesktopMock,
}))

describe('ResponsiveSheet', () => {
  beforeEach(() => {
    isDesktopMock = false
  })

  it('renders drawer on mobile', () => {
    isDesktopMock = false
    render(
      <ResponsiveSheet open title="Test Title" onOpenChange={vi.fn()} context="test">
        <div>Content</div>
      </ResponsiveSheet>
    )
    expect(screen.getByText('Test Title')).toBeInTheDocument()
    expect(screen.getByText('Content')).toBeInTheDocument()
    // Drawer uses vaul, check for drawer slot
    expect(document.querySelector('[data-slot="drawer-content"]')).toBeInTheDocument()
  })

  it('renders sheet on desktop', () => {
    isDesktopMock = true
    render(
      <ResponsiveSheet open title="Desktop Title" onOpenChange={vi.fn()} context="test">
        <div>Desktop Content</div>
      </ResponsiveSheet>
    )
    expect(screen.getByText('Desktop Title')).toBeInTheDocument()
    expect(screen.getByText('Desktop Content')).toBeInTheDocument()
    // Desktop now uses Dialog instead of Sheet
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('has overscroll-contain on mobile drawer', () => {
    isDesktopMock = false
    render(
      <ResponsiveSheet open title="Title" onOpenChange={vi.fn()} context="test">
        <div>Content</div>
      </ResponsiveSheet>
    )
    const scrollContainer = document.querySelector('.overscroll-contain')
    expect(scrollContainer).toBeInTheDocument()
  })

  it('renders description when provided', () => {
    isDesktopMock = true
    render(
      <ResponsiveSheet open title="Title" description="Description text" onOpenChange={vi.fn()} context="test">
        <div>Content</div>
      </ResponsiveSheet>
    )
    expect(screen.getByText('Description text')).toBeInTheDocument()
  })

  it('does not render when closed', () => {
    render(
      <ResponsiveSheet open={false} title="Hidden" onOpenChange={vi.fn()} context="test">
        <div>Hidden Content</div>
      </ResponsiveSheet>
    )
    expect(screen.queryByText('Hidden Content')).not.toBeInTheDocument()
  })
})
