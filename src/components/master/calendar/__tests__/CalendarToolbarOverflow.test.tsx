import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

import { CalendarToolbarOverflow } from '../CalendarToolbarOverflow'

function setViewport(wide: boolean) {
  vi.mocked(window.matchMedia).mockImplementation(((query: string) => ({
    matches: wide,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as never)
}

/**
 * Фаза 4 / п.3 — the calendar toolbar carried seven controls in a `flex-wrap`
 * row inside a fixed-height column. At 360 px it wrapped onto two or three rows
 * and ate the grid it was pinned to protect.
 *
 * The split is by role, not by size: вид / дата / «Новая запись» are how the
 * master navigates and books, so they stay on the bar at every width. Плотность,
 * уведомления при переносе, очередь и легенда are settings and reference — they
 * collapse into one «Ещё» button on mobile and inline again from `sm:` up.
 *
 * The two states are mutually exclusive by media query rather than by
 * `hidden`/`sm:flex` class pairs on purpose: rendering both would put a second,
 * duplicate copy of every control in the DOM and in the a11y tree.
 */
describe('CalendarToolbarOverflow', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('renders its children inline on a wide screen, with no extra button', () => {
    setViewport(true)
    render(
      <CalendarToolbarOverflow>
        <button type="button">Плотность</button>
      </CalendarToolbarOverflow>,
    )
    expect(screen.getByText('Плотность')).toBeInTheDocument()
    expect(screen.queryByTestId('calendar-toolbar-more')).not.toBeInTheDocument()
  })

  it('collapses to a single «Ещё» button on a narrow screen', () => {
    setViewport(false)
    render(
      <CalendarToolbarOverflow>
        <button type="button">Плотность</button>
      </CalendarToolbarOverflow>,
    )
    expect(screen.getByTestId('calendar-toolbar-more')).toBeInTheDocument()
    // Collapsed means collapsed — one control on the bar, not seven.
    expect(screen.queryByText('Плотность')).not.toBeInTheDocument()
  })

  it('reveals the secondary controls when «Ещё» is opened', () => {
    setViewport(false)
    render(
      <CalendarToolbarOverflow>
        <button type="button">Плотность</button>
      </CalendarToolbarOverflow>,
    )
    fireEvent.click(screen.getByTestId('calendar-toolbar-more'))
    expect(screen.getByText('Плотность')).toBeInTheDocument()
  })

  it('renders nothing at all when it has no secondary controls to hold', () => {
    setViewport(false)
    const { container } = render(<CalendarToolbarOverflow>{false}{null}</CalendarToolbarOverflow>)
    expect(container).toBeEmptyDOMElement()
  })

  it('gives the trigger a tap-sized target and an accessible name', () => {
    setViewport(false)
    render(
      <CalendarToolbarOverflow>
        <button type="button">Плотность</button>
      </CalendarToolbarOverflow>,
    )
    const trigger = screen.getByTestId('calendar-toolbar-more')
    expect(trigger).toHaveAccessibleName(/ещё/i)
    expect(trigger).toHaveAttribute('aria-haspopup')
    expect(trigger.className).toMatch(/min-h-\[var\(--tap\)\]/)
  })
})
