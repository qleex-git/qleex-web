import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { CalendarDateNav } from '../CalendarDateNav'

describe('CalendarDateNav', () => {
  it('shows formatted day label', () => {
    render(<CalendarDateNav date={new Date(2026, 3, 4)} view="day" onDateChange={vi.fn()} />)
    // Apr 4 2026 is Saturday
    const label = screen.getByText(/4 апреля/i)
    expect(label).toBeInTheDocument()
  })

  it('shows formatted week label', () => {
    render(<CalendarDateNav date={new Date(2026, 3, 4)} view="week" onDateChange={vi.fn()} />)
    // Week of Mar 30 - Apr 5
    expect(screen.getByText(/30 мар/i)).toBeInTheDocument()
  })

  it('prev button shifts date back by 1 day in day view', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<CalendarDateNav date={new Date(2026, 3, 4)} view="day" onDateChange={onChange} />)

    await user.click(screen.getByLabelText('Назад'))
    expect(onChange).toHaveBeenCalledTimes(1)
    const newDate = onChange.mock.calls[0][0] as Date
    expect(newDate.getDate()).toBe(3)
  })

  it('next button shifts date forward by 1 day in day view', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<CalendarDateNav date={new Date(2026, 3, 4)} view="day" onDateChange={onChange} />)

    await user.click(screen.getByLabelText('Вперёд'))
    expect(onChange).toHaveBeenCalledTimes(1)
    const newDate = onChange.mock.calls[0][0] as Date
    expect(newDate.getDate()).toBe(5)
  })

  it('prev button shifts by 7 days in week view', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<CalendarDateNav date={new Date(2026, 3, 10)} view="week" onDateChange={onChange} />)

    await user.click(screen.getByLabelText('Назад'))
    const newDate = onChange.mock.calls[0][0] as Date
    expect(newDate.getDate()).toBe(3)
  })

  it('shows "Сегодня" button when not viewing today', () => {
    render(<CalendarDateNav date={new Date(2026, 3, 10)} view="day" onDateChange={vi.fn()} />)
    expect(screen.getByText('Сегодня')).toBeInTheDocument()
  })

  it('hides "Сегодня" button when viewing today', () => {
    render(<CalendarDateNav date={new Date()} view="day" onDateChange={vi.fn()} />)
    expect(screen.queryByText('Сегодня')).not.toBeInTheDocument()
  })

  it('"Сегодня" resets to today', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<CalendarDateNav date={new Date(2026, 3, 10)} view="day" onDateChange={onChange} />)

    await user.click(screen.getByText('Сегодня'))
    const newDate = onChange.mock.calls[0][0] as Date
    expect(newDate.toDateString()).toBe(new Date().toDateString())
  })
})
