import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

import { SlotStepSelector, SLOT_STEP_VALUES, SLOT_STEP_PRIMARY, SLOT_TYPE_VALUES, isSlotType } from '../SlotStepSelector'

describe('SlotStepSelector', () => {
  it('exposes exactly the six cadences the backend accepts', () => {
    expect(SLOT_STEP_VALUES).toEqual([5, 10, 15, 20, 30, 60])
    expect(SLOT_STEP_PRIMARY).toEqual([15, 30, 60])
  })

  it('renders the three primary options as a segmented control and marks the current one', () => {
    render(<SlotStepSelector value={30} onChange={vi.fn()} />)
    const thirty = screen.getByRole('radio', { name: /30 мин/ })
    expect(thirty).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('radio', { name: /15 мин/ })).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByRole('radio', { name: /60 мин/ })).toHaveAttribute('aria-checked', 'false')
  })

  it('emits the picked cadence', () => {
    const onChange = vi.fn()
    render(<SlotStepSelector value={15} onChange={onChange} />)
    fireEvent.click(screen.getByRole('radio', { name: /60 мин/ }))
    expect(onChange).toHaveBeenCalledWith(60)
  })

  it('«Другой» reveals the remaining cadences (5 / 10 / 20) and emits them', () => {
    const onChange = vi.fn()
    render(<SlotStepSelector value={15} onChange={onChange} />)
    expect(screen.queryByRole('radio', { name: /^5 мин/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Другой/ }))
    for (const v of [5, 10, 20]) {
      expect(screen.getByRole('radio', { name: new RegExp(`^${v} мин`) })).toBeInTheDocument()
    }
    fireEvent.click(screen.getByRole('radio', { name: /^10 мин/ }))
    expect(onChange).toHaveBeenCalledWith(10)
  })

  it('keeps the extra cadences visible when the saved value is one of them', () => {
    render(<SlotStepSelector value={20} onChange={vi.fn()} />)
    expect(screen.getByRole('radio', { name: /^20 мин/ })).toHaveAttribute('aria-checked', 'true')
  })

  it('explains what the step does WITHOUT calling it a duration, and shows a live example', () => {
    const { rerender } = render(<SlotStepSelector value={30} onChange={vi.fn()} />)
    const example = screen.getByTestId('slot-step-example')
    expect(example).toHaveTextContent('09:00')
    expect(example).toHaveTextContent('09:30')
    expect(example).toHaveTextContent('10:00')
    // The «не длительность услуги» disclaimer is the whole point of the copy.
    expect(screen.getByTestId('slot-step-hint')).toHaveTextContent(/не длительность услуги/i)

    rerender(<SlotStepSelector value={15} onChange={vi.fn()} />)
    expect(screen.getByTestId('slot-step-example')).toHaveTextContent('09:15')
  })

  it('falls back to the engine default (15) when the profile has no value yet', () => {
    render(<SlotStepSelector value={null} onChange={vi.fn()} />)
    expect(screen.getByRole('radio', { name: /15 мин/ })).toHaveAttribute('aria-checked', 'true')
  })
})

describe('SlotStepSelector — тип слотов', () => {
  it('exposes exactly the two slot types the backend accepts', () => {
    expect(SLOT_TYPE_VALUES).toEqual(['FIXED', 'PACKED'])
    expect(isSlotType('PACKED')).toBe(true)
    expect(isSlotType('SOMETHING_ELSE')).toBe(false)
    expect(isSlotType(null)).toBe(false)
  })

  it('renders the type choice as its own radiogroup and marks the current one', () => {
    render(<SlotStepSelector value={30} onChange={vi.fn()} slotType="PACKED" onSlotTypeChange={vi.fn()} />)
    const group = screen.getByRole('radiogroup', { name: 'Как предлагать время' })
    expect(group).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Без окон/ })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('radio', { name: /Ровная сетка/ })).toHaveAttribute('aria-checked', 'false')
  })

  it('emits the picked type', () => {
    const onSlotTypeChange = vi.fn()
    render(<SlotStepSelector value={30} onChange={vi.fn()} slotType="FIXED" onSlotTypeChange={onSlotTypeChange} />)
    fireEvent.click(screen.getByRole('radio', { name: /Без окон/ }))
    expect(onSlotTypeChange).toHaveBeenCalledWith('PACKED')
  })

  it('falls back to the grid mode when the server has no value yet', () => {
    render(<SlotStepSelector value={30} onChange={vi.fn()} slotType={null} onSlotTypeChange={vi.fn()} />)
    expect(screen.getByRole('radio', { name: /Ровная сетка/ })).toHaveAttribute('aria-checked', 'true')
  })

  /**
   * THE test. In «Без окон» the step is genuinely not read by the engine — the
   * anchors are the ends of existing bookings. A control that merely LOOKS dimmer
   * tells a screen-reader user nothing, so the non-operative state has to be in
   * the accessibility tree: aria-disabled on the group, disabled on every option,
   * and a described-by note that says so in words.
   */
  it('declares the step control non-operative in «Без окон» — in the a11y tree, not just in colour', () => {
    const { rerender } = render(
      <SlotStepSelector value={30} onChange={vi.fn()} slotType="FIXED" onSlotTypeChange={vi.fn()} />,
    )
    const stepGroupEnabled = screen.getByRole('radiogroup', { name: 'Шаг записи' })
    expect(stepGroupEnabled).not.toHaveAttribute('aria-disabled', 'true')
    expect(screen.queryByTestId('slot-step-inactive')).not.toBeInTheDocument()

    rerender(<SlotStepSelector value={30} onChange={vi.fn()} slotType="PACKED" onSlotTypeChange={vi.fn()} />)

    const stepGroup = screen.getByRole('radiogroup', { name: 'Шаг записи' })
    expect(stepGroup).toHaveAttribute('aria-disabled', 'true')
    for (const option of screen.getAllByRole('radio', { name: /мин$/ })) {
      expect(option).toBeDisabled()
    }

    // The explanation is programmatically associated, not merely adjacent.
    const noteId = stepGroup.getAttribute('aria-describedby')
    expect(noteId).toBeTruthy()
    const note = document.getElementById(noteId!)
    expect(note).toBe(screen.getByTestId('slot-step-inactive'))
    expect(note).toHaveTextContent(/шаг.*не действует/i)
  })

  it('does not fire onChange from the step control while it is non-operative', () => {
    const onChange = vi.fn()
    render(<SlotStepSelector value={30} onChange={onChange} slotType="PACKED" onSlotTypeChange={vi.fn()} />)
    fireEvent.click(screen.getByRole('radio', { name: /^15 мин/ }))
    expect(onChange).not.toHaveBeenCalled()
  })

  it('warns that an empty day shows a single time in «Без окон» — and drops the warning in grid mode', () => {
    const { rerender } = render(
      <SlotStepSelector value={30} onChange={vi.fn()} slotType="PACKED" onSlotTypeChange={vi.fn()} />,
    )
    expect(screen.getByTestId('slot-packed-empty-note')).toHaveTextContent(/одно время/i)

    rerender(<SlotStepSelector value={30} onChange={vi.fn()} slotType="FIXED" onSlotTypeChange={vi.fn()} />)
    expect(screen.queryByTestId('slot-packed-empty-note')).not.toBeInTheDocument()
  })

  it('swaps the live example for the mode, and keeps it announced', () => {
    const { rerender } = render(
      <SlotStepSelector value={30} onChange={vi.fn()} slotType="FIXED" onSlotTypeChange={vi.fn()} />,
    )
    const gridExample = screen.getByTestId('slot-step-example')
    expect(gridExample).toHaveAttribute('role', 'status')
    expect(gridExample).toHaveAttribute('aria-live', 'polite')
    expect(gridExample).toHaveTextContent('09:30')

    rerender(<SlotStepSelector value={30} onChange={vi.fn()} slotType="PACKED" onSlotTypeChange={vi.fn()} />)
    const packedExample = screen.getByTestId('slot-step-example')
    expect(packedExample).toHaveAttribute('role', 'status')
    expect(packedExample).toHaveAttribute('aria-live', 'polite')
    // Anchored on a booking end, NOT on the 09:00/09:30 grid.
    expect(packedExample).toHaveTextContent('12:40')
    expect(packedExample).not.toHaveTextContent('09:30')
  })

  it('never leaks the wire vocabulary into the master-facing copy', () => {
    const { container } = render(
      <SlotStepSelector value={30} onChange={vi.fn()} slotType="PACKED" onSlotTypeChange={vi.fn()} />,
    )
    expect(container.textContent).not.toMatch(/FIXED|PACKED|кандидат|якор/i)
  })
})
