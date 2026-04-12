import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

vi.mock('@/components/ui/calendar', () => ({
  Calendar: () => React.createElement('div', { 'data-testid': 'calendar' }),
}))
vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
  PopoverTrigger: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
  PopoverContent: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
}))

import { VacationSection } from '../VacationSection'

const baseProps = {
  onVacation: false,
  vacationEnd: undefined as string | undefined,
  vacStart: '',
  vacEnd: '',
  onVacStartChange: vi.fn(),
  onVacEndChange: vi.fn(),
  onSetVacation: vi.fn(),
  onClearVacation: vi.fn(),
  isSaving: false,
}

describe('VacationSection', () => {
  it('renders the vacation section heading', () => {
    render(<VacationSection {...baseProps} />)
    expect(screen.getByText('Отпуск')).toBeInTheDocument()
  })

  it('shows vacation form when not on vacation', () => {
    render(<VacationSection {...baseProps} />)
    const buttons = screen.getAllByRole('button')
    expect(buttons.length).toBeGreaterThanOrEqual(1)
  })

  it('shows cancel-vacation button when on vacation', () => {
    render(<VacationSection {...baseProps} onVacation={true} vacationEnd="2025-07-01" />)
    const cancelBtn = screen.getAllByRole('button').find(b => /отмен|снять|очист/i.test(b.textContent ?? ''))
    expect(cancelBtn).toBeDefined()
  })

  it('calls onClearVacation when cancel clicked', () => {
    const onClear = vi.fn()
    render(<VacationSection {...baseProps} onVacation={true} vacationEnd="2025-07-01" onClearVacation={onClear} />)
    const cancelBtn = screen.getAllByRole('button').find(b => /отмен|снять|очист/i.test(b.textContent ?? ''))
    if (cancelBtn) fireEvent.click(cancelBtn)
    expect(onClear).toHaveBeenCalled()
  })
})
