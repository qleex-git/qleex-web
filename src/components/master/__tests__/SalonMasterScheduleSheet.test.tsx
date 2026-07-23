import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'

vi.mock('@/components/shared/ResponsiveSheet', () => ({
  ResponsiveSheet: ({ children, open, title }: { children: React.ReactNode; open: boolean; title: string }) =>
    open ? React.createElement('div', { 'data-testid': 'sheet' }, React.createElement('h2', null, title), children) : null,
}))

vi.mock('@/app/master/schedule/ScheduleWeeklyEditor', () => ({
  ScheduleWeeklyEditor: ({ onSave }: { onSave: () => void }) =>
    React.createElement('div', { 'data-testid': 'schedule-editor' },
      React.createElement('button', { onClick: onSave }, 'Сохранить расписание'),
    ),
}))

vi.mock('@/app/master/schedule/CyclicScheduleEditor', () => ({
  CyclicScheduleEditor: () => React.createElement('div', { 'data-testid': 'cyclic-editor' }, 'cyclic'),
}))

vi.mock('@/components/master/TimeInput', () => ({
  TimeInput: () => React.createElement('input', { 'data-testid': 'time-input' }),
}))

import { SalonMasterScheduleSheet } from '../SalonMasterScheduleSheet'

const baseProps = {
  onOpenChange: vi.fn(),
  onSave: vi.fn(),
  onSaveScheduleConfig: vi.fn(),
  onClearToWeekly: vi.fn(),
  isPending: false,
  scheduleConfigPending: false,
  today: '2026-07-23',
}

describe('SalonMasterScheduleSheet', () => {
  it('renders nothing when closed', () => {
    render(<SalonMasterScheduleSheet open={false} master={null} {...baseProps} />)
    expect(screen.queryByTestId('sheet')).not.toBeInTheDocument()
  })

  it('renders the weekly editor when open on a WEEKLY master', () => {
    const master = { displayName: 'Анна', schedule: [], services: [], scheduleType: 'WEEKLY' }
    render(<SalonMasterScheduleSheet open={true} master={master as never} {...baseProps} />)
    expect(screen.getByTestId('schedule-editor')).toBeInTheDocument()
    expect(screen.queryByTestId('cyclic-editor')).not.toBeInTheDocument()
  })

  it('hydrates to the cyclic editor when the master is on a CYCLIC rotation', () => {
    const master = {
      displayName: 'Виктор', schedule: [], services: [], scheduleType: 'CYCLIC',
      cycleWorkDays: 2, cycleOffDays: 2, cycleAnchorDate: '2026-08-01',
      cycleStartTime: '09:00:00', cycleEndTime: '21:00:00',
    }
    render(<SalonMasterScheduleSheet open={true} master={master as never} {...baseProps} />)
    expect(screen.getByTestId('cyclic-editor')).toBeInTheDocument()
    expect(screen.queryByTestId('schedule-editor')).not.toBeInTheDocument()
  })

  it('toggling a CYCLIC master to WEEKLY fires the silent clear (not the sheet-closing save)', async () => {
    const onClearToWeekly = vi.fn()
    const onSaveScheduleConfig = vi.fn()
    const master = {
      displayName: 'Галина', schedule: [], services: [], scheduleType: 'CYCLIC',
      cycleWorkDays: 2, cycleOffDays: 2, cycleAnchorDate: '2026-08-01',
      cycleStartTime: '09:00:00', cycleEndTime: '21:00:00',
    }
    render(
      <SalonMasterScheduleSheet
        open={true} master={master as never}
        {...baseProps} onClearToWeekly={onClearToWeekly} onSaveScheduleConfig={onSaveScheduleConfig}
      />,
    )
    await userEvent.click(screen.getByText('По дням недели'))
    expect(onClearToWeekly).toHaveBeenCalledTimes(1)
    // The clear must NOT go through the sheet-closing save path.
    expect(onSaveScheduleConfig).not.toHaveBeenCalled()
  })

  it('shows master name in title', () => {
    const master = { displayName: 'Борис', schedule: [], services: [], scheduleType: 'WEEKLY' }
    render(<SalonMasterScheduleSheet open={true} master={master as never} {...baseProps} />)
    expect(screen.getByText(/Борис/)).toBeInTheDocument()
  })
})
