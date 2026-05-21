import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

import { ExceptionCalendar } from '../ExceptionCalendar'

const calendarDays = [
  '2025-06-09', '2025-06-10', '2025-06-11', '2025-06-12',
  '2025-06-13', '2025-06-14', '2025-06-15',
]

describe('ExceptionCalendar', () => {
  it('renders day buttons for each calendar day', () => {
    render(
      <ExceptionCalendar
        calendarDays={calendarDays}
        exceptionMap={new Map()}
        customHoursDate={null}
        customStart="" customEnd=""
        onToggleDayOff={vi.fn()}
        onOpenCustomHours={vi.fn()}
        onCustomStartChange={vi.fn()}
        onCustomEndChange={vi.fn()}
        onSaveCustomHours={vi.fn()}
        onCloseCustomHours={vi.fn()}
        isSaving={false}
      />,
    )
    // Should render 7 day buttons
    const buttons = screen.getAllByRole('button')
    expect(buttons.length).toBeGreaterThanOrEqual(7)
  })

  it('calls onToggleDayOff when day button clicked', () => {
    const onToggle = vi.fn()
    render(
      <ExceptionCalendar
        calendarDays={calendarDays}
        exceptionMap={new Map()}
        customHoursDate={null}
        customStart="" customEnd=""
        onToggleDayOff={onToggle}
        onOpenCustomHours={vi.fn()}
        onCustomStartChange={vi.fn()}
        onCustomEndChange={vi.fn()}
        onSaveCustomHours={vi.fn()}
        onCloseCustomHours={vi.fn()}
        isSaving={false}
      />,
    )
    const buttons = screen.getAllByRole('button')
    // Wave 11a — calendar renders 30 buttons; index 0 always present.
    fireEvent.click(buttons[0]!)
    expect(onToggle).toHaveBeenCalledWith('2025-06-09')
  })

  it('styles day-off days differently', () => {
    const exceptions = new Map([
      ['2025-06-10', { id: 'e1', date: '2025-06-10', type: 'DAY_OFF' as const }],
    ])
    render(
      <ExceptionCalendar
        calendarDays={calendarDays}
        exceptionMap={exceptions}
        customHoursDate={null}
        customStart="" customEnd=""
        onToggleDayOff={vi.fn()}
        onOpenCustomHours={vi.fn()}
        onCustomStartChange={vi.fn()}
        onCustomEndChange={vi.fn()}
        onSaveCustomHours={vi.fn()}
        onCloseCustomHours={vi.fn()}
        isSaving={false}
      />,
    )
    // Day-off should have line-through or error styling
    const dayButtons = screen.getAllByRole('button')
    const dayOffBtn = dayButtons[1]! // June 10 = second day — index always present for 30-day grid.
    expect(dayOffBtn.className).toMatch(/line-through|error|red/)
  })
})
