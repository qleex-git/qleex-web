import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

import { TimeBlocksSection } from '../TimeBlocksSection'

const calendarDays = ['2025-06-09', '2025-06-10', '2025-06-11']

describe('TimeBlocksSection', () => {
  it('renders day buttons for each calendar day', () => {
    render(<TimeBlocksSection timeBlocks={[]} calendarDays={calendarDays} onOpenSheet={vi.fn()} />)
    const buttons = screen.getAllByRole('button')
    expect(buttons.length).toBeGreaterThanOrEqual(3)
  })

  it('calls onOpenSheet with date when day clicked', () => {
    const onOpen = vi.fn()
    render(<TimeBlocksSection timeBlocks={[]} calendarDays={calendarDays} onOpenSheet={onOpen} />)
    const buttons = screen.getAllByRole('button')
    // Wave 11a — `getAllByRole` returns `HTMLElement[]`; under
    // `noUncheckedIndexedAccess` `[0]` is `HTMLElement | undefined`.
    // The buttons are rendered from 30 calendarDays — index 0/1 exist.
    fireEvent.click(buttons[0]!)
    expect(onOpen).toHaveBeenCalledWith('2025-06-09')
  })

  it('highlights days that have time blocks', () => {
    const blocks = [
      { id: 'tb1', startsAt: '2025-06-10T10:00:00Z', endsAt: '2025-06-10T11:00:00Z', reason: 'Перерыв' },
    ]
    render(<TimeBlocksSection timeBlocks={blocks as never} calendarDays={calendarDays} onOpenSheet={vi.fn()} />)
    // Day with blocks should have amber/highlight styling
    const buttons = screen.getAllByRole('button')
    const dayWithBlock = buttons[1]! // June 10 — Wave 11a `!`-assert past noUncheckedIndexedAccess.
    expect(dayWithBlock.className).toMatch(/amber|yellow|warning/)
  })
})
