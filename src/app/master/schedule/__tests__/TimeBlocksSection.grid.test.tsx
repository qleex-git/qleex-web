import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

import { TimeBlocksSection } from '../TimeBlocksSection'

// 2025-06-11 is a Wednesday — the first day of this window sits in the middle of
// a week, which is exactly what the old flat grid mislabelled.
const calendarDays = ['2025-06-11', '2025-06-12', '2025-06-13', '2025-06-14']

/**
 * Фаза 4 / п.2. `min-w-[336px]` on a 7-column grid inside a `p-4` Section is a
 * REAL overflow at 360 px (336 > 296 px of bled content width) — and it was an
 * invisible one: `overflow-x-auto` with no edge affordance and no tab stop, i.e.
 * the exact defect `gridScroll` was written to fix for the calendar matrices.
 *
 * The fix is the same two-part answer as ExceptionCalendar: reclaim the Section
 * gutter (+32 px → 320 px at 360 px viewport) so seven 44 px columns actually
 * fit and nothing scrolls, and keep the residual scroll honest below that width.
 *
 * Aligning the days to weekday columns is what lets a cell shrink to 44 px at
 * all: the column header carries «Пн…Вс», so the cell only has to hold a day
 * number (~16 px) plus a «14:30» block label (~25 px at text-2xs), both of which
 * clear the 36 px of content a 44 px cell leaves after `p-1`. The old
 * «11 июн» label needed ~42 px and could not.
 */
describe('TimeBlocksSection — grid sizing', () => {
  it('floors the grid at seven tap-sized columns instead of the ad-hoc 336px', () => {
    render(<TimeBlocksSection timeBlocks={[]} calendarDays={calendarDays} onOpenSheet={vi.fn()} />)
    const grid = screen.getByTestId('time-blocks-grid')
    expect(grid.className).toMatch(/min-w-\[320px\]/)
    expect(grid.className).not.toMatch(/min-w-\[336px\]/)
    expect(grid.className).toMatch(/gap-0\.5/)
  })

  it('reclaims the Section gutter so the floor fits a 360px screen', () => {
    render(<TimeBlocksSection timeBlocks={[]} calendarDays={calendarDays} onOpenSheet={vi.fn()} />)
    const scroller = screen.getByTestId('time-blocks-scroller')
    expect(scroller.className).toMatch(/-mx-4/)
    expect(scroller.className).toMatch(/sm:mx-0/)
  })

  it('aligns days to weekday columns and labels those columns', () => {
    render(<TimeBlocksSection timeBlocks={[]} calendarDays={calendarDays} onOpenSheet={vi.fn()} />)
    // Header row exists…
    const header = screen.getByTestId('time-blocks-weekdays')
    expect(header).toHaveTextContent('Пн')
    expect(header).toHaveTextContent('Вс')
    // …and Wednesday's cell is preceded by two spacers so it lands in column 3.
    expect(screen.getAllByTestId('time-blocks-spacer')).toHaveLength(2)
  })

  it('keeps the weekday reachable without a per-cell label at every width', () => {
    render(<TimeBlocksSection timeBlocks={[]} calendarDays={calendarDays} onOpenSheet={vi.fn()} />)
    // The cell's accessible name still carries the full date — the visual label
    // is now just the day number, so nothing is lost to a screen reader.
    expect(screen.getByTestId('time-blocks-day-2025-06-11')).toHaveAccessibleName(/11 июн/i)
  })
})
