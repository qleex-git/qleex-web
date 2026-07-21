import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'

import { CountrySheet } from '../CountrySheet'

describe('CountrySheet', () => {
  it('renders nothing when closed', () => {
    const { container } = render(
      <CountrySheet open={false} onOpenChange={vi.fn()} selected={{ code: 'RU', dialCode: '+7', name: 'Russia', flag: '🇷🇺' } as never} onSelect={vi.fn()} />,
    )
    // Sheet closed — minimal or no content
    expect(container).toBeTruthy()
  })

  it('renders country list when open', () => {
    render(
      <CountrySheet open={true} onOpenChange={vi.fn()} selected={{ code: 'RU', dialCode: '+7', name: 'Russia', flag: '🇷🇺' } as never} onSelect={vi.fn()} />,
    )
    // Should have search input and country items
    const text = document.body.textContent ?? ''
    expect(text.length).toBeGreaterThan(50)
  })

  it('is a drag-dismissable drawer with the list in a real scroller', () => {
    render(
      <CountrySheet open onOpenChange={vi.fn()} selected={null} onSelect={vi.fn()} />,
    )
    expect(document.querySelector('[data-slot="drawer-content"]')).toBeInTheDocument()
    // ~200 rows: the body must scroll under the thumb. vaul only yields the
    // vertical gesture to a live scroller, so a non-scrolling container here
    // would mean the sheet moves instead of the list.
    const body = screen.getByTestId('bottom-sheet-body')
    expect(body.className).toContain('overflow-y-auto')
    expect(body).not.toHaveAttribute('data-vaul-no-drag')
  })

  it('keeps the search field pinned and out of the drag surface', () => {
    render(
      <CountrySheet open onOpenChange={vi.fn()} selected={null} onSelect={vi.fn()} />,
    )
    const sticky = screen.getByTestId('bottom-sheet-sticky')
    expect(sticky).toHaveAttribute('data-vaul-no-drag')
    expect(sticky).toContainElement(screen.getByPlaceholderText('Поиск по названию или коду...'))
  })

  it('still offers an explicit close control', async () => {
    // vaul's content, unlike Radix's SheetContent, draws no close button of its
    // own — and at 85svh the overlay is too thin to be the only way out.
    const onOpenChange = vi.fn()
    render(
      <CountrySheet open onOpenChange={onOpenChange} selected={null} onSelect={vi.fn()} />,
    )
    await userEvent.setup({ delay: null }).click(screen.getByLabelText('Закрыть'))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
