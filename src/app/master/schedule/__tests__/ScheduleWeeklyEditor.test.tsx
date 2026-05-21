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

  it('calls onSave when save button clicked', () => {
    const onSave = vi.fn()
    render(<ScheduleWeeklyEditor schedule={makeSchedule()} onToggle={vi.fn()} onSetTime={vi.fn()} onSave={onSave} isSaving={false} />)
    const saveBtn = screen.getByRole('button', { name: /Сохранить/i })
    fireEvent.click(saveBtn)
    expect(onSave).toHaveBeenCalled()
  })

  it('save button disabled when isSaving', () => {
    render(<ScheduleWeeklyEditor schedule={makeSchedule()} onToggle={vi.fn()} onSetTime={vi.fn()} onSave={vi.fn()} isSaving={true} />)
    const saveBtn = screen.getByRole('button', { name: /Сохраняем|Сохранить/i })
    expect(saveBtn).toBeDisabled()
  })
})
