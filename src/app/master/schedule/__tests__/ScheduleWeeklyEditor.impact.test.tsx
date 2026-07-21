import { describe, it, expect, vi, beforeAll } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

import { ScheduleWeeklyEditor } from '../ScheduleWeeklyEditor'
import { defaultSchedule, type Schedule } from '../schedule-utils'

beforeAll(() => { Element.prototype.scrollIntoView = vi.fn() })

function sched(patch: Record<string, Schedule[string]> = {}): Schedule {
  // `noUncheckedIndexedAccess` widens a spread of an index-signature type to
  // `| undefined`; defaultSchedule() seeds every key, so re-assert.
  return { ...defaultSchedule(), ...patch } as Schedule
}
const workingMon = sched({ MONDAY: { enabled: true, startTime: '09:00', endTime: '18:00' } })

const noop = vi.fn()

describe('ScheduleWeeklyEditor — booking impact of Save', () => {
  it('does not open the destructive dialog at all when nothing is affected', () => {
    const onSave = vi.fn()
    render(
      <ScheduleWeeklyEditor
        schedule={workingMon}
        onToggle={noop}
        onSetTime={noop}
        onSave={onSave}
        isSaving={false}
        impact={{ labels: [], horizonDays: 30 }}
      />,
    )
    fireEvent.click(screen.getByTestId('schedule-save-btn'))
    expect(screen.queryByTestId('schedule-confirm-dialog')).not.toBeInTheDocument()
    expect(onSave).toHaveBeenCalledTimes(1)
  })

  it('names the affected bookings instead of saying "может отменить"', () => {
    render(
      <ScheduleWeeklyEditor
        schedule={workingMon}
        onToggle={noop}
        onSetTime={noop}
        onSave={vi.fn()}
        isSaving={false}
        impact={{ labels: ['24 июл, 10:00 — Анна', '25 июл, 12:00 — Маникюр'], horizonDays: 30 }}
      />,
    )
    fireEvent.click(screen.getByTestId('schedule-save-btn'))
    const dialog = screen.getByTestId('schedule-confirm-dialog')
    expect(dialog).toHaveTextContent('24 июл, 10:00 — Анна')
    expect(dialog).toHaveTextContent('25 июл, 12:00 — Маникюр')
    expect(dialog.textContent).not.toMatch(/может отменить/i)
  })

  it('falls back to honest generic copy — and still confirms — when the impact is unknown', () => {
    render(
      <ScheduleWeeklyEditor schedule={workingMon} onToggle={noop} onSetTime={noop} onSave={vi.fn()} isSaving={false} />,
    )
    fireEvent.click(screen.getByTestId('schedule-save-btn'))
    const dialog = screen.getByTestId('schedule-confirm-dialog')
    // "будут отменены" — a statement of the rule, not a guess about this master.
    expect(dialog).toHaveTextContent(/будут отменены/i)
    expect(dialog.textContent).not.toMatch(/может отменить/i)
  })
})

describe('ScheduleWeeklyEditor — «+ Добавить интервал» never disappears silently', () => {
  // 22:00 leaves no room for gap(60) + length(60) before 23:59 → canAddInterval false.
  const fullMon = sched({ MONDAY: { enabled: true, startTime: '09:00', endTime: '22:00' } })

  it('keeps the control visible but disabled, with the reason', () => {
    render(
      <ScheduleWeeklyEditor
        schedule={fullMon}
        onToggle={noop}
        onSetTime={noop}
        onSave={noop}
        isSaving={false}
        splitDay
        onAddInterval={vi.fn()}
        onRemoveInterval={vi.fn()}
        onSetIntervalTime={vi.fn()}
      />,
    )
    const btn = screen.getByLabelText('Добавить интервал (Пн)')
    expect(btn).toBeDisabled()
    const reasonId = btn.getAttribute('aria-describedby')!
    expect(document.getElementById(reasonId)?.textContent).toMatch(/не осталось места/i)
  })

  it('is enabled when there is room', () => {
    render(
      <ScheduleWeeklyEditor
        schedule={workingMon}
        onToggle={noop}
        onSetTime={noop}
        onSave={noop}
        isSaving={false}
        splitDay
        onAddInterval={vi.fn()}
        onRemoveInterval={vi.fn()}
        onSetIntervalTime={vi.fn()}
      />,
    )
    expect(screen.getByLabelText('Добавить интервал (Пн)')).toBeEnabled()
  })

  it('renders no split-day affordances when splitDay is not declared', () => {
    render(<ScheduleWeeklyEditor schedule={workingMon} onToggle={noop} onSetTime={noop} onSave={noop} isSaving={false} />)
    expect(screen.queryByLabelText('Добавить интервал (Пн)')).not.toBeInTheDocument()
  })
})

describe('ScheduleWeeklyEditor — validation is bound to the offending field', () => {
  const inverted = sched({ MONDAY: { enabled: true, startTime: '18:00', endTime: '09:00' } })

  it('marks the day whose window is inverted and points the input at the message', () => {
    render(<ScheduleWeeklyEditor schedule={inverted} onToggle={noop} onSetTime={noop} onSave={noop} isSaving={false} />)
    const error = screen.getByTestId('schedule-validation-error')
    expect(error).toHaveAttribute('role', 'alert')
    const start = screen.getByLabelText('Начало рабочего дня, Пн — часы')
    expect(start).toHaveAttribute('aria-invalid', 'true')
    expect(start.getAttribute('aria-describedby')).toContain(error.id)
  })

  it('leaves other days unflagged', () => {
    const twoDays = sched({
      MONDAY: { enabled: true, startTime: '18:00', endTime: '09:00' },
      TUESDAY: { enabled: true, startTime: '09:00', endTime: '18:00' },
    })
    render(<ScheduleWeeklyEditor schedule={twoDays} onToggle={noop} onSetTime={noop} onSave={noop} isSaving={false} />)
    expect(screen.getByLabelText('Начало рабочего дня, Вт — часы')).not.toHaveAttribute('aria-invalid')
  })
})

describe('ScheduleWeeklyEditor — copying is one secondary control, not a row under every day', () => {
  const twoWorking = sched({
    MONDAY: { enabled: true, startTime: '10:00', endTime: '20:00' },
    TUESDAY: { enabled: true, startTime: '11:00', endTime: '19:00' },
  })

  it('renders the copy affordance exactly once for a two-day week', () => {
    render(
      <ScheduleWeeklyEditor
        schedule={twoWorking}
        onToggle={noop}
        onSetTime={noop}
        onApplyToAll={vi.fn()}
        onApplyToWeekdays={vi.fn()}
        onSave={noop}
        isSaving={false}
      />,
    )
    expect(screen.getAllByTestId('schedule-copy-hours')).toHaveLength(1)
  })

  it('copies from the day the master picked as the source', () => {
    const onApplyToAll = vi.fn()
    render(
      <ScheduleWeeklyEditor
        schedule={twoWorking}
        onToggle={noop}
        onSetTime={noop}
        onApplyToAll={onApplyToAll}
        onApplyToWeekdays={vi.fn()}
        onSave={noop}
        isSaving={false}
      />,
    )
    fireEvent.change(screen.getByLabelText('День-источник'), { target: { value: 'TUESDAY' } })
    fireEvent.click(screen.getByLabelText(/на все дни недели/i))
    expect(onApplyToAll).toHaveBeenCalledWith('TUESDAY')
  })
})
