import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

import { CyclicScheduleEditor, buildCyclePreview } from '../CyclicScheduleEditor'

const TODAY = '2026-08-01'

// A ready-to-save initial config so the Save button is enabled without having to
// drive the popover calendar (anchor already set).
const filled = {
  cycleWorkDays: 2,
  cycleOffDays: 2,
  cycleAnchorDate: '2026-08-01',
  cycleStartTime: '09:00',
  cycleEndTime: '18:00',
  scheduleEffectiveFrom: null,
  scheduleEffectiveTo: null,
}

describe('buildCyclePreview', () => {
  it('marks work/off days by the rotation, from the anchor', () => {
    // 2/2 from 2026-08-01 → work, work, off, off, work, work, …
    const days = buildCyclePreview('2026-08-01', 2, 2, '2026-08-01', 6)
    expect(days.map((d) => d.working)).toEqual([true, true, false, false, true, true])
    expect(days.every((d) => d.started)).toBe(true)
  })

  it('treats days before the anchor as not-yet-started (off)', () => {
    const days = buildCyclePreview('2026-08-03', 1, 1, '2026-08-01', 3)
    expect(days[0]).toMatchObject({ date: '2026-08-01', started: false, working: false })
    expect(days[1]).toMatchObject({ date: '2026-08-02', started: false, working: false })
    expect(days[2]).toMatchObject({ date: '2026-08-03', started: true, working: true })
  })

  it('handles a full-off tail (5/2)', () => {
    const days = buildCyclePreview('2026-08-01', 5, 2, '2026-08-01', 7)
    expect(days.map((d) => d.working)).toEqual([true, true, true, true, true, false, false])
  })
})

describe('CyclicScheduleEditor', () => {
  it('renders the preset rotations and marks the one from the saved config', () => {
    render(<CyclicScheduleEditor initial={filled} today={TODAY} onSave={vi.fn()} isSaving={false} />)
    expect(screen.getByRole('radio', { name: '2 через 2' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('radio', { name: '5 через 2' })).toHaveAttribute('aria-checked', 'false')
  })

  it('saves the picked rotation through onSave with the exact CYCLIC body', () => {
    const onSave = vi.fn()
    render(<CyclicScheduleEditor initial={filled} today={TODAY} onSave={onSave} isSaving={false} />)

    fireEvent.click(screen.getByRole('radio', { name: '5 через 2' }))
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить сменный график' }))

    expect(onSave).toHaveBeenCalledWith({
      scheduleType: 'CYCLIC',
      cycleWorkDays: 5,
      cycleOffDays: 2,
      cycleAnchorDate: '2026-08-01',
      cycleStartTime: '09:00',
      cycleEndTime: '18:00',
      scheduleEffectiveFrom: null,
      scheduleEffectiveTo: null,
    })
  })

  it('«Своя схема» reveals the work/off steppers and they drive the saved body', () => {
    const onSave = vi.fn()
    render(<CyclicScheduleEditor initial={filled} today={TODAY} onSave={onSave} isSaving={false} />)

    expect(screen.queryByTestId('cyclic-custom-scheme')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Своя схема' }))
    expect(screen.getByTestId('cyclic-custom-scheme')).toBeInTheDocument()

    // 2 → 3 work days.
    fireEvent.click(screen.getByRole('button', { name: 'Рабочих дней: больше' }))
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить сменный график' }))

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ scheduleType: 'CYCLIC', cycleWorkDays: 3, cycleOffDays: 2 }),
    )
  })

  it('disables Save while the working-hours window is inverted', () => {
    render(
      <CyclicScheduleEditor
        initial={{ ...filled, cycleStartTime: '18:00', cycleEndTime: '09:00' }}
        today={TODAY}
        onSave={vi.fn()}
        isSaving={false}
      />,
    )
    expect(screen.getByRole('button', { name: 'Сохранить сменный график' })).toBeDisabled()
    expect(screen.getByText('Конец рабочего дня должен быть позже начала')).toBeInTheDocument()
  })

  it('previews the next two weeks once an anchor is set', () => {
    render(<CyclicScheduleEditor initial={filled} today={TODAY} onSave={vi.fn()} isSaving={false} />)
    const preview = screen.getByTestId('cyclic-preview')
    // 14 day chips, first two working (2/2 from the anchor).
    const chips = preview.querySelectorAll('[data-working]')
    expect(chips).toHaveLength(14)
    expect(chips[0]).toHaveAttribute('data-working', 'true')
    expect(chips[2]).toHaveAttribute('data-working', 'false')
  })
})
