import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

import { ScheduleWeeklyEditor } from '../ScheduleWeeklyEditor'
import { defaultSchedule, DAYS } from '../schedule-utils'

vi.mock('@/components/master/TimeInput', () => ({
  TimeInput: ({ value, onChange }: { value: string; onChange: (v: string) => void }) =>
    React.createElement('input', { 'data-testid': 'time-input', value, onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value) }),
}))

function makeSchedule(overrides: Record<string, { enabled: boolean; startTime: string; endTime: string }> = {}) {
  return { ...defaultSchedule(), ...overrides }
}

describe('ScheduleWeeklyEditor', () => {
  it('renders all 7 day labels', () => {
    render(<ScheduleWeeklyEditor schedule={makeSchedule()} onToggle={vi.fn()} onSetTime={vi.fn()} onSave={vi.fn()} isSaving={false} />)
    for (const day of DAYS) {
      // Check for aria-label on toggles which include the day name
      expect(screen.getByLabelText(new RegExp(day.label, 'i'))).toBeInTheDocument()
    }
  })

  it('all toggles are off for default schedule', () => {
    render(<ScheduleWeeklyEditor schedule={makeSchedule()} onToggle={vi.fn()} onSetTime={vi.fn()} onSave={vi.fn()} isSaving={false} />)
    const toggles = screen.getAllByRole('switch')
    expect(toggles).toHaveLength(7)
    toggles.forEach(t => expect(t).toHaveAttribute('aria-checked', 'false'))
  })

  it('enabled days show time inputs', () => {
    const sched = makeSchedule({ MONDAY: { enabled: true, startTime: '09:00', endTime: '18:00' } })
    render(<ScheduleWeeklyEditor schedule={sched} onToggle={vi.fn()} onSetTime={vi.fn()} onSave={vi.fn()} isSaving={false} />)
    const mondayToggle = screen.getAllByRole('switch')[0]
    expect(mondayToggle).toHaveAttribute('aria-checked', 'true')
    // TimeInput mocked as data-testid="time-input"
    const timeInputs = screen.getAllByTestId('time-input')
    expect(timeInputs.length).toBeGreaterThanOrEqual(2) // at least start + end
  })

  it('calls onToggle when day toggle clicked', () => {
    const onToggle = vi.fn()
    render(<ScheduleWeeklyEditor schedule={makeSchedule()} onToggle={onToggle} onSetTime={vi.fn()} onSave={vi.fn()} isSaving={false} />)
    const toggles = screen.getAllByRole('switch')
    // Wave 11a — 7 weekday rows render 7 switches; index 0 = Monday.
    fireEvent.click(toggles[0]!)
    expect(onToggle).toHaveBeenCalledWith('MONDAY')
  })

  const validMon = makeSchedule({ MONDAY: { enabled: true, startTime: '09:00', endTime: '18:00' } })

  it('save button disabled (no working day) for the default all-off schedule', () => {
    render(<ScheduleWeeklyEditor schedule={makeSchedule()} onToggle={vi.fn()} onSetTime={vi.fn()} onSave={vi.fn()} isSaving={false} />)
    expect(screen.getByTestId('schedule-save-btn')).toBeDisabled()
    expect(screen.getByTestId('schedule-validation-error')).toHaveTextContent(/хотя бы один рабочий день/i)
  })

  it('save button disabled + error when an enabled day has end <= start', () => {
    const bad = makeSchedule({ MONDAY: { enabled: true, startTime: '18:00', endTime: '09:00' } })
    render(<ScheduleWeeklyEditor schedule={bad} onToggle={vi.fn()} onSetTime={vi.fn()} onSave={vi.fn()} isSaving={false} />)
    expect(screen.getByTestId('schedule-save-btn')).toBeDisabled()
    expect(screen.getByTestId('schedule-validation-error')).toBeInTheDocument()
  })

  it('valid schedule: Save opens confirm dialog, and only confirming calls onSave', () => {
    const onSave = vi.fn()
    render(<ScheduleWeeklyEditor schedule={validMon} onToggle={vi.fn()} onSetTime={vi.fn()} onSave={onSave} isSaving={false} />)
    const saveBtn = screen.getByTestId('schedule-save-btn')
    expect(saveBtn).not.toBeDisabled()
    // Clicking Save must NOT save directly — it opens the destructive confirm.
    fireEvent.click(saveBtn)
    expect(onSave).not.toHaveBeenCalled()
    fireEvent.click(screen.getByTestId('schedule-confirm-save'))
    expect(onSave).toHaveBeenCalledTimes(1)
  })

  it('save button disabled when isSaving', () => {
    render(<ScheduleWeeklyEditor schedule={validMon} onToggle={vi.fn()} onSetTime={vi.fn()} onSave={vi.fn()} isSaving={true} />)
    const saveBtn = screen.getByRole('button', { name: /Сохраняем|Сохранить/i })
    expect(saveBtn).toBeDisabled()
  })

  describe('bulk-apply (copy hours)', () => {
    const enabledMon = makeSchedule({ MONDAY: { enabled: true, startTime: '10:00', endTime: '20:00' } })

    it('shows copy buttons on enabled rows only when the handler is wired', () => {
      const { rerender } = render(
        <ScheduleWeeklyEditor schedule={enabledMon} onToggle={vi.fn()} onSetTime={vi.fn()} onSave={vi.fn()} isSaving={false} />
      )
      // No onApplyToAll → no bulk row.
      expect(screen.queryByLabelText(/на все дни недели/i)).not.toBeInTheDocument()

      rerender(
        <ScheduleWeeklyEditor schedule={enabledMon} onToggle={vi.fn()} onSetTime={vi.fn()} onApplyToAll={vi.fn()} onApplyToWeekdays={vi.fn()} onSave={vi.fn()} isSaving={false} />
      )
      expect(screen.getByLabelText(/Скопировать часы \(Пн\) на все дни недели/i)).toBeInTheDocument()
      expect(screen.getByLabelText(/Скопировать часы \(Пн\) на будни/i)).toBeInTheDocument()
    })

    it('does not show copy buttons on a disabled (day-off) row', () => {
      // All days off by default → even with the handler wired, no bulk row renders.
      render(<ScheduleWeeklyEditor schedule={makeSchedule()} onToggle={vi.fn()} onSetTime={vi.fn()} onApplyToAll={vi.fn()} onApplyToWeekdays={vi.fn()} onSave={vi.fn()} isSaving={false} />)
      expect(screen.queryByLabelText(/на все дни недели/i)).not.toBeInTheDocument()
    })

    it('calls onApplyToAll / onApplyToWeekdays with the source day key', () => {
      const onApplyToAll = vi.fn()
      const onApplyToWeekdays = vi.fn()
      render(
        <ScheduleWeeklyEditor schedule={enabledMon} onToggle={vi.fn()} onSetTime={vi.fn()} onApplyToAll={onApplyToAll} onApplyToWeekdays={onApplyToWeekdays} onSave={vi.fn()} isSaving={false} />
      )
      fireEvent.click(screen.getByLabelText(/на все дни недели/i))
      expect(onApplyToAll).toHaveBeenCalledWith('MONDAY')
      fireEvent.click(screen.getByLabelText(/на будни/i))
      expect(onApplyToWeekdays).toHaveBeenCalledWith('MONDAY')
    })
  })
})
