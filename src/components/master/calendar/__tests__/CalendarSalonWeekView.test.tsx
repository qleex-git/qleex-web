import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

// CalendarSalonWeekView may use its own internal grid rendering, not CalendarTimeGrid directly
// We mock at a higher level — just ensure it doesn't crash on render

vi.mock('@/hooks/useMediaQuery', () => ({
  useMediaQuery: () => true, // desktop by default
}))

import { CalendarSalonWeekView } from '../CalendarSalonWeekView'

const sampleColumn = {
  masterId: 'sm1',
  displayName: 'Анна',
  avatarUrl: null,
  isUnassigned: false,
  bookings: [],
  schedule: [{ dayOfWeek: 'MONDAY', startTime: '09:00', endTime: '18:00' }],
}

describe('CalendarSalonWeekView', () => {
  it('renders without crashing', () => {
    const { container } = render(<CalendarSalonWeekView date={new Date('2025-06-09')} columns={[sampleColumn] as never} filteredMasterIds={null} onSelectBooking={vi.fn()} />)
    expect(container.firstChild).toBeTruthy()
  })

  it('renders with empty columns', () => {
    const { container } = render(<CalendarSalonWeekView date={new Date('2025-06-09')} columns={[]} filteredMasterIds={null} onSelectBooking={vi.fn()} />)
    expect(container.firstChild).toBeTruthy()
  })

  it('applies master filter without crash', () => {
    const columns = [
      { ...sampleColumn, masterId: 'sm1' },
      { ...sampleColumn, masterId: 'sm2', displayName: 'Борис' },
    ]
    const { container } = render(<CalendarSalonWeekView date={new Date('2025-06-09')} columns={columns as never} filteredMasterIds={new Set(['sm1'])} onSelectBooking={vi.fn()} />)
    expect(container.firstChild).toBeTruthy()
  })
})
