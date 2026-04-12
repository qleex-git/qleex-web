import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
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

vi.mock('@/components/master/TimeInput', () => ({
  TimeInput: () => React.createElement('input', { 'data-testid': 'time-input' }),
}))

import { SalonMasterScheduleSheet } from '../SalonMasterScheduleSheet'

describe('SalonMasterScheduleSheet', () => {
  it('renders nothing when closed', () => {
    render(<SalonMasterScheduleSheet open={false} onOpenChange={vi.fn()} master={null} onSave={vi.fn()} isPending={false} />)
    expect(screen.queryByTestId('sheet')).not.toBeInTheDocument()
  })

  it('renders schedule editor when open', () => {
    const master = { displayName: 'Анна', schedule: [], services: [] }
    render(<SalonMasterScheduleSheet open={true} onOpenChange={vi.fn()} master={master as never} onSave={vi.fn()} isPending={false} />)
    expect(screen.getByTestId('schedule-editor')).toBeInTheDocument()
  })

  it('shows master name in title', () => {
    const master = { displayName: 'Борис', schedule: [], services: [] }
    render(<SalonMasterScheduleSheet open={true} onOpenChange={vi.fn()} master={master as never} onSave={vi.fn()} isPending={false} />)
    expect(screen.getByText(/Борис/)).toBeInTheDocument()
  })
})
