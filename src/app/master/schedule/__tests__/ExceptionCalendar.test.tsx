import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

import { ExceptionCalendar } from '../ExceptionCalendar'

// Фаза 4 — the window is no longer a caller-supplied 30-day list; the component
// pages by calendar month off `today` (see ExceptionCalendar.month.test.tsx).
const TODAY = '2025-06-09'

describe('ExceptionCalendar', () => {
  it('renders a day button for every day of the month on show', () => {
    render(
      <ExceptionCalendar
        today={TODAY}
        exceptionMap={new Map()}
        onToggleDayOff={vi.fn()}
      />,
    )
    expect(screen.getByTestId('exc-day-2025-06-01')).toBeInTheDocument()
    expect(screen.getByTestId('exc-day-2025-06-30')).toBeInTheDocument()
    expect(screen.queryByTestId('exc-day-2025-07-01')).not.toBeInTheDocument()
  })

  it('calls onToggleDayOff when day button clicked', () => {
    const onToggle = vi.fn()
    render(
      <ExceptionCalendar
        today={TODAY}
        exceptionMap={new Map()}
        onToggleDayOff={onToggle}
      />,
    )
    fireEvent.click(screen.getByTestId(`exc-day-${TODAY}`))
    expect(onToggle).toHaveBeenCalledWith(TODAY)
  })

  it('styles day-off days differently', () => {
    const exceptions = new Map([
      ['2025-06-10', { id: 'e1', date: '2025-06-10', type: 'DAY_OFF' as const }],
    ])
    render(
      <ExceptionCalendar
        today={TODAY}
        exceptionMap={exceptions}
        onToggleDayOff={vi.fn()}
      />,
    )
    expect(screen.getByTestId('exc-day-2025-06-10').className).toMatch(/line-through|error|red/)
  })
})
