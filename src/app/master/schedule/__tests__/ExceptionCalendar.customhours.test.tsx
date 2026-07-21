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

// Фаза 4 — the visible window is now derived from `today` (month paging),
// not handed in as a day list.
const TODAY = '2025-06-09'

function editableProps() {
  return {
    onToggleDayOff: vi.fn(),
    onSetDayOff: vi.fn(),
    onSetCustomHours: vi.fn(),
    onClearException: vi.fn(),
  }
}

describe('ExceptionCalendar — CUSTOM_HOURS', () => {
  it('keeps the legacy tap-to-toggle behaviour when the custom-hours handlers are absent', () => {
    const onToggleDayOff = vi.fn()
    render(<ExceptionCalendar today={TODAY} exceptionMap={new Map()} onToggleDayOff={onToggleDayOff} />)
    fireEvent.click(screen.getByTestId('exc-day-2025-06-09'))
    expect(onToggleDayOff).toHaveBeenCalledWith('2025-06-09')
    expect(screen.queryByTestId('exception-editor')).not.toBeInTheDocument()
  })

  it('opens the per-date editor instead of toggling when wired', () => {
    const p = editableProps()
    render(<ExceptionCalendar today={TODAY} exceptionMap={new Map()} {...p} />)
    fireEvent.click(screen.getByTestId('exc-day-2025-06-09'))
    expect(screen.getByTestId('exception-editor')).toBeInTheDocument()
    expect(p.onToggleDayOff).not.toHaveBeenCalled()
  })

  it('marks the date a day off', () => {
    const p = editableProps()
    render(<ExceptionCalendar today={TODAY} exceptionMap={new Map()} {...p} />)
    fireEvent.click(screen.getByTestId('exc-day-2025-06-09'))
    fireEvent.click(screen.getByRole('button', { name: /^Выходной$/i }))
    expect(p.onSetDayOff).toHaveBeenCalledWith('2025-06-09')
  })

  it('clears an existing exception back to a normal working day', () => {
    const p = editableProps()
    const map = new Map<string, ExceptionEntry>([
      ['2025-06-09', { id: 'e1', date: '2025-06-09', type: 'DAY_OFF' }],
    ])
    render(<ExceptionCalendar today={TODAY} exceptionMap={map} {...p} />)
    fireEvent.click(screen.getByTestId('exc-day-2025-06-09'))
    fireEvent.click(screen.getByRole('button', { name: /Рабочий день/i }))
    expect(p.onClearException).toHaveBeenCalledWith('2025-06-09')
  })

  it('saves custom hours for the date', () => {
    const p = editableProps()
    render(<ExceptionCalendar today={TODAY} exceptionMap={new Map()} {...p} />)
    fireEvent.click(screen.getByTestId('exc-day-2025-06-09'))
    fireEvent.click(screen.getByRole('button', { name: /Особые часы/i }))
    fireEvent.change(screen.getByLabelText(/Начало особых часов/i), { target: { value: '11:00' } })
    fireEvent.change(screen.getByLabelText(/Конец особых часов/i), { target: { value: '16:00' } })
    fireEvent.click(screen.getByTestId('exception-hours-save'))
    expect(p.onSetCustomHours).toHaveBeenCalledWith('2025-06-09', '11:00', '16:00')
  })

  it('refuses to save when the end is not after the start', () => {
    const p = editableProps()
    render(<ExceptionCalendar today={TODAY} exceptionMap={new Map()} {...p} />)
    fireEvent.click(screen.getByTestId('exc-day-2025-06-09'))
    fireEvent.click(screen.getByRole('button', { name: /Особые часы/i }))
    fireEvent.change(screen.getByLabelText(/Конец особых часов/i), { target: { value: '09:00' } })
    fireEvent.change(screen.getByLabelText(/Начало особых часов/i), { target: { value: '11:00' } })
    expect(screen.getByTestId('exception-hours-save')).toBeDisabled()
    expect(screen.getByTestId('exception-hours-error')).toHaveTextContent(/позже начала/i)
    expect(p.onSetCustomHours).not.toHaveBeenCalled()
  })

  it('enforces the backend 30-minute minimum window', () => {
    const p = editableProps()
    render(<ExceptionCalendar today={TODAY} exceptionMap={new Map()} {...p} />)
    fireEvent.click(screen.getByTestId('exc-day-2025-06-09'))
    fireEvent.click(screen.getByRole('button', { name: /Особые часы/i }))
    fireEvent.change(screen.getByLabelText(/Начало особых часов/i), { target: { value: '11:00' } })
    fireEvent.change(screen.getByLabelText(/Конец особых часов/i), { target: { value: '11:20' } })
    expect(screen.getByTestId('exception-hours-save')).toBeDisabled()
    expect(screen.getByTestId('exception-hours-error')).toHaveTextContent(/30 минут/i)
    expect(p.onSetCustomHours).not.toHaveBeenCalled()
  })

  it('shows the custom hours on the calendar cell', () => {
    const p = editableProps()
    const map = new Map<string, ExceptionEntry>([
      ['2025-06-10', { id: 'e2', date: '2025-06-10', type: 'CUSTOM_HOURS', startTime: '12:00', endTime: '17:00' }],
    ])
    render(<ExceptionCalendar today={TODAY} exceptionMap={map} {...p} />)
    expect(screen.getByText('12:00–17:00')).toBeInTheDocument()
  })

  it('prefills the editor from an existing CUSTOM_HOURS entry', () => {
    const p = editableProps()
    const map = new Map<string, ExceptionEntry>([
      ['2025-06-10', { id: 'e2', date: '2025-06-10', type: 'CUSTOM_HOURS', startTime: '12:00', endTime: '17:00' }],
    ])
    render(<ExceptionCalendar today={TODAY} exceptionMap={map} {...p} />)
    fireEvent.click(screen.getByTestId('exc-day-2025-06-10'))
    expect(screen.getByLabelText(/Начало особых часов/i)).toHaveValue('12:00')
    expect(screen.getByLabelText(/Конец особых часов/i)).toHaveValue('17:00')
  })
})
