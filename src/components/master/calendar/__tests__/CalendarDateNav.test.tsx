import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { CalendarDateNav } from '../CalendarDateNav'

describe('CalendarDateNav', () => {
  it('shows formatted day label', () => {
    render(<CalendarDateNav date={new Date(2026, 3, 4)} view="day" onDateChange={vi.fn()} />)
    // Apr 4 2026 is Saturday
    expect(screen.getByText(/4 апреля/i)).toBeInTheDocument()
  })

  it('shows formatted week label snapped to Monday', () => {
    // Apr 4 2026 is Saturday → Monday = Mar 30
    render(<CalendarDateNav date={new Date(2026, 3, 4)} view="week" onDateChange={vi.fn()} />)
    expect(screen.getByText(/30–5 апреля/i)).toBeInTheDocument()
  })

  it('prev button shifts date back by 1 day in day view', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<CalendarDateNav date={new Date(2026, 3, 4)} view="day" onDateChange={onChange} />)

    await user.click(screen.getByLabelText('Назад'))
    expect(onChange).toHaveBeenCalledTimes(1)
    const newDate = onChange.mock.calls[0]![0] as Date
    expect(newDate.getDate()).toBe(3)
  })

  it('next button shifts date forward by 1 day in day view', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<CalendarDateNav date={new Date(2026, 3, 4)} view="day" onDateChange={onChange} />)

    await user.click(screen.getByLabelText('Вперёд'))
    expect(onChange).toHaveBeenCalledTimes(1)
    const newDate = onChange.mock.calls[0]![0] as Date
    expect(newDate.getDate()).toBe(5)
  })

  it('prev button shifts by 7 days in week view', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<CalendarDateNav date={new Date(2027, 0, 15)} view="week" onDateChange={onChange} />)

    await user.click(screen.getByLabelText('Назад'))
    const newDate = onChange.mock.calls[0]![0] as Date
    expect(newDate.getDate()).toBe(8) // Jan 15 - 7 = Jan 8
  })

  it('prev button shifts by 3 days in 3day view', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<CalendarDateNav date={new Date(2027, 0, 15)} view="3day" onDateChange={onChange} />)

    await user.click(screen.getByLabelText('Назад'))
    const newDate = onChange.mock.calls[0]![0] as Date
    expect(newDate.getDate()).toBe(12) // Jan 15 - 3 = Jan 12
  })

  it('shows "Сегодня" button when not viewing today', () => {
    render(<CalendarDateNav date={new Date(2027, 0, 15)} view="day" onDateChange={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Сегодня' })).toBeInTheDocument()
  })

  it('shows "Сегодня" label (not button) when viewing today', () => {
    render(<CalendarDateNav date={new Date()} view="day" onDateChange={vi.fn()} />)
    // "Сегодня" appears as weekday label, not as a navigation button
    expect(screen.queryByRole('button', { name: 'Сегодня' })).not.toBeInTheDocument()
  })

  it('"Сегодня" button resets to today', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<CalendarDateNav date={new Date(2027, 0, 15)} view="day" onDateChange={onChange} />)

    await user.click(screen.getByRole('button', { name: 'Сегодня' }))
    const newDate = onChange.mock.calls[0]![0] as Date
    expect(newDate.toDateString()).toBe(new Date().toDateString())
  })
})
