import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

import { BottomSheet } from '../BottomSheet'

/**
 * Structural contract for the shared bottom-sheet primitive (M7).
 *
 * Gestures themselves are unobservable in jsdom — vaul drives them from real
 * PointerEvents plus layout measurements that jsdom does not produce. What IS
 * observable, and what actually regressed historically, is the *configuration*
 * around the gesture: which root is used, whether focus moves in, which
 * subtrees are exempt from dragging, and whether the body is a real scroller.
 * Those are the assertions below.
 */
describe('BottomSheet', () => {
  it('renders a vaul drawer, not a Radix sheet', () => {
    render(
      <BottomSheet open onOpenChange={vi.fn()} title="Заголовок">
        <div>Тело</div>
      </BottomSheet>,
    )
    expect(document.querySelector('[data-slot="drawer-content"]')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="sheet-content"]')).not.toBeInTheDocument()
  })

  it('moves focus into the sheet on open (vaul defaults autoFocus to false)', () => {
    render(
      <BottomSheet open onOpenChange={vi.fn()} title="Заголовок">
        <button type="button">Первая кнопка</button>
      </BottomSheet>,
    )
    const content = document.querySelector('[data-slot="drawer-content"]')!
    expect(content.contains(document.activeElement)).toBe(true)
  })

  it('exposes the body as a real scroll container so a drag over a long list scrolls it', () => {
    render(
      <BottomSheet open onOpenChange={vi.fn()} title="Заголовок">
        <div>Тело</div>
      </BottomSheet>,
    )
    const body = screen.getByTestId('bottom-sheet-body')
    expect(body.className).toContain('overflow-y-auto')
    expect(body.className).toContain('overscroll-contain')
  })

  it('keeps the body draggable by default (scroll-top drag closes, the standard sheet idiom)', () => {
    render(
      <BottomSheet open onOpenChange={vi.fn()} title="Заголовок">
        <div>Тело</div>
      </BottomSheet>,
    )
    expect(screen.getByTestId('bottom-sheet-body')).not.toHaveAttribute('data-vaul-no-drag')
  })

  it('exempts the body from dragging when dragFromHandleOnly is set', () => {
    render(
      <BottomSheet open onOpenChange={vi.fn()} title="Заголовок" dragFromHandleOnly>
        <div>Тело</div>
      </BottomSheet>,
    )
    expect(screen.getByTestId('bottom-sheet-body')).toHaveAttribute('data-vaul-no-drag')
  })

  it('renders a sticky region above the scroller that is exempt from dragging', () => {
    render(
      <BottomSheet
        open
        onOpenChange={vi.fn()}
        title="Заголовок"
        stickyTop={<input aria-label="Поиск" />}
      >
        <div>Тело</div>
      </BottomSheet>,
    )
    const sticky = screen.getByTestId('bottom-sheet-sticky')
    // A text field inside a drag surface is unusable: selecting text is a drag.
    expect(sticky).toHaveAttribute('data-vaul-no-drag')
    expect(sticky.compareDocumentPosition(screen.getByTestId('bottom-sheet-body')))
      .toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it('keeps the title accessible when visually hidden', () => {
    render(
      <BottomSheet open onOpenChange={vi.fn()} title="Авторизация" titleHidden>
        <div>Тело</div>
      </BottomSheet>,
    )
    expect(screen.getByText('Авторизация')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="drawer-title"]')).toBeInTheDocument()
  })

  it('clears the inherited max-height cap when a fixed height is requested', () => {
    render(
      <BottomSheet open onOpenChange={vi.fn()} title="Заголовок" heightClass="h-[85svh]">
        <div>Тело</div>
      </BottomSheet>,
    )
    const classes = document.querySelector('[data-slot="drawer-content"]')!.className.split(' ')
    // `ui/drawer` pins `data-[vaul-drawer-direction=bottom]:max-h-[80svh]`.
    // `h-[85svh]` is a DIFFERENT property group, so it does not displace the
    // cap on its own — left alone, the sheet would render at 80svh and the
    // requested height would be a lie. BottomSheet must neutralise the cap.
    expect(classes).not.toContain('data-[vaul-drawer-direction=bottom]:max-h-[80svh]')
    expect(classes).toContain('h-[85svh]')
  })

  it('neutralises the cap with a value tailwind-merge actually recognises', () => {
    render(
      <BottomSheet open onOpenChange={vi.fn()} title="Заголовок" heightClass="h-[85svh]">
        <div>Тело</div>
      </BottomSheet>,
    )
    const classes = document.querySelector('[data-slot="drawer-content"]')!.className.split(' ')
    // Regression pin for a trap that costs an afternoon each time: `max-h-none`
    // is NOT in tailwind-merge 3.5.0's max-h scale, so
    // `data-[vaul-drawer-direction=bottom]:max-h-none` is an unknown class —
    // it displaces nothing and both it and the base cap reach the browser.
    // Arbitrary values (and `max-h-full`) are recognised and do displace it.
    expect(classes).not.toContain('data-[vaul-drawer-direction=bottom]:max-h-none')
  })

  it('does not render content when closed', () => {
    render(
      <BottomSheet open={false} onOpenChange={vi.fn()} title="Заголовок">
        <div>Тело</div>
      </BottomSheet>,
    )
    expect(screen.queryByText('Тело')).not.toBeInTheDocument()
  })
})
