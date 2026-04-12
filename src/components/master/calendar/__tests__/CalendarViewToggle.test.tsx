import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

import { CalendarViewToggle } from '../CalendarViewToggle'

describe('CalendarViewToggle', () => {
  it('renders day and week buttons', () => {
    render(<CalendarViewToggle view="day" onViewChange={vi.fn()} />)
    expect(screen.getByText('День')).toBeInTheDocument()
    expect(screen.getByText('Неделя')).toBeInTheDocument()
  })

  it('renders 3-day button by default', () => {
    render(<CalendarViewToggle view="day" onViewChange={vi.fn()} />)
    expect(screen.getByText('3 дня')).toBeInTheDocument()
  })

  it('hides 3-day button when hide3Day is true', () => {
    render(<CalendarViewToggle view="day" onViewChange={vi.fn()} hide3Day />)
    expect(screen.queryByText('3 дня')).not.toBeInTheDocument()
  })

  it('calls onViewChange when button clicked', () => {
    const onViewChange = vi.fn()
    render(<CalendarViewToggle view="day" onViewChange={onViewChange} />)
    fireEvent.click(screen.getByText('3 дня'))
    expect(onViewChange).toHaveBeenCalledWith('3day')
  })

  it('highlights active view', () => {
    render(<CalendarViewToggle view="3day" onViewChange={vi.fn()} />)
    const activeBtn = screen.getByText('3 дня').closest('button')
    expect(activeBtn?.className).toMatch(/bg-white|shadow|font-semibold/)
  })
})
