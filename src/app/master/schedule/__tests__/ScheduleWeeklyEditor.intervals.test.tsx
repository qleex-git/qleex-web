import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

import { ScheduleWeeklyEditor } from '../ScheduleWeeklyEditor'
import { defaultSchedule, type Schedule } from '../schedule-utils'

vi.mock('@/components/master/TimeInput', () => ({
  TimeInput: ({ value, onChange, 'aria-label': label }: { value: string; onChange: (v: string) => void; 'aria-label'?: string }) =>
    React.createElement('input', {
      'data-testid': 'time-input',
      'aria-label': label,
      value,
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value),
    }),
}))

function splitMonday(): Schedule {
  const s = defaultSchedule()
  s.MONDAY = { enabled: true, startTime: '09:00', endTime: '13:00', extraIntervals: [{ startTime: '15:00', endTime: '19:00' }] }
  return s
}

function singleMonday(): Schedule {
  const s = defaultSchedule()
  s.MONDAY = { enabled: true, startTime: '09:00', endTime: '13:00' }
  return s
}

const noop = () => {}

describe('ScheduleWeeklyEditor — split-day intervals', () => {
  it('hides the "add interval" affordance when the handler is not wired (salon editor)', () => {
    render(<ScheduleWeeklyEditor schedule={singleMonday()} onToggle={noop} onSetTime={noop} onSave={noop} isSaving={false} />)
    expect(screen.queryByLabelText(/Добавить интервал/i)).not.toBeInTheDocument()
  })

  it('shows "add interval" on enabled rows when wired, and calls it with the day key', () => {
    const onAddInterval = vi.fn()
    render(
      <ScheduleWeeklyEditor
        schedule={singleMonday()}
        onToggle={noop}
        onSetTime={noop}
        splitDay
        onAddInterval={onAddInterval}
        onRemoveInterval={vi.fn()}
        onSetIntervalTime={vi.fn()}
        onSave={noop}
        isSaving={false}
      />,
    )
    // exactly one enabled day → exactly one add button
    const add = screen.getByLabelText(/Добавить интервал \(Пн\)/i)
    fireEvent.click(add)
    expect(onAddInterval).toHaveBeenCalledWith('MONDAY')
  })

  it('renders one time-input pair per window and a remove button for the extra window', () => {
    render(
      <ScheduleWeeklyEditor
        schedule={splitMonday()}
        onToggle={noop}
        onSetTime={noop}
        splitDay
        onAddInterval={vi.fn()}
        onRemoveInterval={vi.fn()}
        onSetIntervalTime={vi.fn()}
        onSave={noop}
        isSaving={false}
      />,
    )
    expect(screen.getAllByTestId('time-input')).toHaveLength(4)
    expect(screen.getByDisplayValue('15:00')).toBeInTheDocument()
    expect(screen.getByDisplayValue('19:00')).toBeInTheDocument()
    expect(screen.getByLabelText(/Удалить интервал 2 \(Пн\)/i)).toBeInTheDocument()
  })

  it('calls onRemoveInterval with the window index', () => {
    const onRemoveInterval = vi.fn()
    render(
      <ScheduleWeeklyEditor
        schedule={splitMonday()}
        onToggle={noop}
        onSetTime={noop}
        splitDay
        onAddInterval={vi.fn()}
        onRemoveInterval={onRemoveInterval}
        onSetIntervalTime={vi.fn()}
        onSave={noop}
        isSaving={false}
      />,
    )
    fireEvent.click(screen.getByLabelText(/Удалить интервал 2 \(Пн\)/i))
    expect(onRemoveInterval).toHaveBeenCalledWith('MONDAY', 1)
  })

  it('routes edits of the extra window through onSetIntervalTime with its index', () => {
    const onSetIntervalTime = vi.fn()
    render(
      <ScheduleWeeklyEditor
        schedule={splitMonday()}
        onToggle={noop}
        onSetTime={noop}
        splitDay
        onAddInterval={vi.fn()}
        onRemoveInterval={vi.fn()}
        onSetIntervalTime={onSetIntervalTime}
        onSave={noop}
        isSaving={false}
      />,
    )
    fireEvent.change(screen.getByDisplayValue('15:00'), { target: { value: '16:00' } })
    expect(onSetIntervalTime).toHaveBeenCalledWith('MONDAY', 1, 'startTime', '16:00')
  })

  it('still calls the legacy onSetTime for the primary window when onSetIntervalTime is absent', () => {
    const onSetTime = vi.fn()
    render(<ScheduleWeeklyEditor schedule={singleMonday()} onToggle={noop} onSetTime={onSetTime} onSave={noop} isSaving={false} />)
    fireEvent.change(screen.getByDisplayValue('09:00'), { target: { value: '10:00' } })
    expect(onSetTime).toHaveBeenCalledWith('MONDAY', 'startTime', '10:00')
  })

  it('blocks Save and explains when two windows of a day overlap', () => {
    const s = defaultSchedule()
    s.MONDAY = { enabled: true, startTime: '09:00', endTime: '16:00', extraIntervals: [{ startTime: '15:00', endTime: '19:00' }] }
    render(
      <ScheduleWeeklyEditor
        schedule={s}
        onToggle={noop}
        onSetTime={noop}
        splitDay
        onAddInterval={vi.fn()}
        onRemoveInterval={vi.fn()}
        onSetIntervalTime={vi.fn()}
        onSave={noop}
        isSaving={false}
      />,
    )
    expect(screen.getByTestId('schedule-save-btn')).toBeDisabled()
    expect(screen.getByTestId('schedule-validation-error')).toHaveTextContent(/пересека/i)
  })
})
