import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

import { ExceptionCalendar } from '../ExceptionCalendar'
import type { ExceptionEntry } from '../schedule-utils'

vi.mock('@/components/master/TimeInput', () => ({
  TimeInput: ({ value, onChange, 'aria-label': label }: { value: string; onChange: (v: string) => void; 'aria-label'?: string }) =>
    React.createElement('input', {
      'aria-label': label,
      value,
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value),
    }),
}))

const TODAY = '2026-07-15'

function editableProps() {
  return {
    onToggleDayOff: vi.fn(),
    onSetDayOff: vi.fn(),
    onSetCustomHours: vi.fn(),
    onClearException: vi.fn(),
  }
}

function renderCal(over: Partial<React.ComponentProps<typeof ExceptionCalendar>> = {}) {
  const p = editableProps()
  render(<ExceptionCalendar today={TODAY} exceptionMap={new Map()} {...p} {...over} />)
  return p
}

/**
 * Фаза 4 / п.1 — the window was `Array.from({length: 30})` from today, with no
 * way to move. A разовый выходной 40 days out was unreachable; отпуск в сентябре
 * only via the separate VacationSection. These tests state what paging must do
 * AND what it must not: no forward cap (the server has none), no past writes
 * (the server rejects them), and no interference with the pending-undo action.
 */
describe('ExceptionCalendar — month paging', () => {
  it('opens on the month containing today', () => {
    renderCal()
    expect(screen.getByTestId('exception-month-label')).toHaveTextContent(/июль\s+2026/i)
    expect(screen.getByTestId('exc-day-2026-07-15')).toBeInTheDocument()
  })

  it('reaches a date 40 days out — the case the 30-day window made impossible', () => {
    const p = renderCal()
    // 2026-07-15 + 40 = 2026-08-24: not on the July page…
    expect(screen.queryByTestId('exc-day-2026-08-24')).not.toBeInTheDocument()
    fireEvent.click(screen.getByTestId('exception-month-next'))
    // …reachable in one tap, and writable.
    fireEvent.click(screen.getByTestId('exc-day-2026-08-24'))
    fireEvent.click(screen.getByRole('button', { name: /^Выходной$/i }))
    expect(p.onSetDayOff).toHaveBeenCalledWith('2026-08-24')
  })

  it('does not invent a forward horizon the server does not have', () => {
    renderCal()
    const next = screen.getByTestId('exception-month-next')
    // Twelve months forward stays enabled — `upsertScheduleException` caps the
    // COUNT of exceptions (365), never how far ahead a date may be.
    for (let i = 0; i < 12; i++) {
      expect(next).not.toBeDisabled()
      fireEvent.click(next)
    }
    expect(screen.getByTestId('exception-month-label')).toHaveTextContent(/июль\s+2027/i)
  })

  it('refuses to page before the current month — the server rejects past dates', () => {
    renderCal()
    expect(screen.getByTestId('exception-month-prev')).toBeDisabled()
  })

  it('renders the already-elapsed days of the current month as non-editable', () => {
    const p = renderCal()
    const past = screen.getByTestId('exc-day-2026-07-01')
    expect(past).toBeDisabled()
    fireEvent.click(past)
    expect(screen.queryByTestId('exception-editor')).not.toBeInTheDocument()
    expect(p.onSetDayOff).not.toHaveBeenCalled()
  })

  it('closes a per-date editor when the month changes so it cannot edit an off-screen date', () => {
    renderCal()
    fireEvent.click(screen.getByTestId('exc-day-2026-07-20'))
    expect(screen.getByTestId('exception-editor')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('exception-month-next'))
    expect(screen.queryByTestId('exception-editor')).not.toBeInTheDocument()
  })

  it('keeps showing exceptions stored on other months once paged to them', () => {
    const map = new Map<string, ExceptionEntry>([
      ['2026-09-03', { id: 'e9', date: '2026-09-03', type: 'CUSTOM_HOURS', startTime: '12:00', endTime: '17:00' }],
    ])
    renderCal({ exceptionMap: map })
    fireEvent.click(screen.getByTestId('exception-month-next'))
    fireEvent.click(screen.getByTestId('exception-month-next'))
    expect(screen.getByTestId('exc-day-2026-09-03')).toHaveTextContent('12:00–17:00')
  })

  it('blocks a NEW date once the master is at the 365-exception cap, but still lets an existing one be edited', () => {
    const map = new Map<string, ExceptionEntry>([
      ['2026-07-20', { id: 'e1', date: '2026-07-20', type: 'DAY_OFF' }],
    ])
    const p = renderCal({ exceptionMap: map, exceptionCount: 365 })

    fireEvent.click(screen.getByTestId('exc-day-2026-07-21'))
    expect(screen.getByTestId('exception-cap-notice')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Выходной$/i })).not.toBeInTheDocument()

    // The stored date is an UPDATE, not a new row — the server allows it.
    fireEvent.click(screen.getByTestId('exc-day-2026-07-20'))
    expect(screen.queryByTestId('exception-cap-notice')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Рабочий день/i }))
    expect(p.onClearException).toHaveBeenCalledWith('2026-07-20')
  })
})

/**
 * Фаза 4 / п.2 — «reflow сеток расписания вместо min-w».
 *
 * Measured, not asserted by feel (360 px viewport, the narrowest common Android):
 *   360 − 40 (master layout `px-5`) − 32 (Section `p-4`) = 288 px of content.
 *   288 px / 7 columns with `gap-1` = 37.7 px per cell — under the 44 px `--tap`
 *   floor, i.e. today's `min-w-[280px]` never even triggers the scroller (280 < 296)
 *   and the grid is silently sub-tap instead.
 *
 * A week is seven columns; that does not reflow. What DOES reflow is the gutter:
 * bleeding the grid over the Section padding gives back 32 px → 320 px, and at
 * `gap-0.5` that is exactly 7 × 44 + 6 × 2 = 320 px. So ≥360 px fits real tap
 * targets with NO scroll, and only below ~352 px does the residual scroll appear —
 * where it gets the calendar's treatment (visible hint + keyboard-reachable region,
 * both conditional on real overflow) instead of an invisible one.
 *
 * jsdom has no layout, so the widths themselves are unverifiable here; what is
 * verifiable is that the floor equals the tap budget and the escape hatch exists.
 */
describe('ExceptionCalendar — grid sizing', () => {
  it('floors the grid at seven tap-sized columns rather than an arbitrary min-w', () => {
    renderCal()
    const grid = screen.getByTestId('exception-grid')
    // 7 × 44 + 6 × 2 = 320
    expect(grid.className).toMatch(/min-w-\[320px\]/)
    expect(grid.className).toMatch(/gap-0\.5/)
    expect(grid.className).toMatch(/grid-cols-7/)
  })

  it('bleeds over the Section gutter on mobile so the 320px floor fits a 360px screen', () => {
    renderCal()
    const scroller = screen.getByTestId('exception-grid-scroller')
    expect(scroller.className).toMatch(/-mx-4/)
    expect(scroller.className).toMatch(/sm:mx-0/)
    expect(scroller.className).toMatch(/overflow-x-auto/)
  })
})
