import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

import { CalendarTimeGrid } from '../CalendarTimeGrid'
import { HOUR_HEIGHT_PX } from '../calendar-utils'

const config = { startHour: 9, endHour: 18, totalRows: 9, heightPx: 9 * HOUR_HEIGHT_PX }

describe('CalendarTimeGrid', () => {
  it('renders time labels for each hour', () => {
    render(<CalendarTimeGrid config={config}><div /></CalendarTimeGrid>)
    expect(screen.getByText('09:00')).toBeInTheDocument()
    expect(screen.getByText('12:00')).toBeInTheDocument()
    expect(screen.getByText('17:00')).toBeInTheDocument()
  })

  it('renders children inside the grid', () => {
    render(<CalendarTimeGrid config={config}><div data-testid="booking-block">Block</div></CalendarTimeGrid>)
    expect(screen.getByTestId('booking-block')).toBeInTheDocument()
  })

  it('renders column headers when provided', () => {
    const headers = [
      { day: 'Пн', num: '9', isToday: true },
      { day: 'Вт', num: '10', isToday: false },
    ]
    render(<CalendarTimeGrid config={config} columns={2} columnHeaders={headers}><div /></CalendarTimeGrid>)
    expect(screen.getByText('Пн')).toBeInTheDocument()
    expect(screen.getByText('Вт')).toBeInTheDocument()
  })

  it('highlights today column header', () => {
    const headers = [
      { day: 'Пн', num: '9', isToday: true },
      { day: 'Вт', num: '10', isToday: false },
    ]
    render(<CalendarTimeGrid config={config} columns={2} columnHeaders={headers}><div /></CalendarTimeGrid>)
    const todayNum = screen.getByText('9')
    expect(todayNum.className).toMatch(/primary|bg-primary/)
  })
})
