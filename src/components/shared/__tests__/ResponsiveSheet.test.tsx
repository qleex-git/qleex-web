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

  it('moves focus into the mobile drawer on open', () => {
    // Regression pin for all 57 consumers at once. The mobile half is a vaul
    // drawer, and vaul defaults `autoFocus` to false AND preventDefaults
    // Radix's onOpenAutoFocus — so for as long as this component configured the
    // drawer itself, opening a sheet left the keyboard/switch-control user
    // parked on the trigger with the next Tab walking the page BEHIND the
    // sheet. The Radix Sheet these all started as moved focus in.
    isDesktopMock = false
    render(
      <ResponsiveSheet open title="Title" onOpenChange={vi.fn()} context="test">
        <button type="button">Действие</button>
      </ResponsiveSheet>
    )
    const content = document.querySelector('[data-slot="drawer-content"]')!
    expect(content.contains(document.activeElement)).toBe(true)
  })

  it('renders the mobile half through the shared bottom sheet', () => {
    isDesktopMock = false
    render(
      <ResponsiveSheet open title="Title" onOpenChange={vi.fn()} context="test">
        <div>Content</div>
      </ResponsiveSheet>
    )
    // Delegation, not duplication: the gesture/scroll/focus contract lives in
    // BottomSheet so the eight surfaces migrated in M7 and these 57 cannot
    // drift apart again.
    expect(screen.getByTestId('bottom-sheet-body')).toBeInTheDocument()
  })

  it('keeps its own height cap through the delegation', () => {
    isDesktopMock = false
    render(
      <ResponsiveSheet open title="Title" onOpenChange={vi.fn()} context="test">
        <div>Content</div>
      </ResponsiveSheet>
    )
    const classes = document.querySelector('[data-slot="drawer-content"]')!.className.split(' ')
    // Written WITH the vaul direction prefix, because tailwind-merge only
    // resolves a conflict when the variant matches too — an unprefixed
    // `max-h-*` would leave the base `…:max-h-[80svh]` alive alongside it.
    expect(classes).toContain('data-[vaul-drawer-direction=bottom]:max-h-[min(85svh,720px)]')
    expect(classes).not.toContain('data-[vaul-drawer-direction=bottom]:max-h-[80svh]')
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
