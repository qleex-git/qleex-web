import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CalendarMoveNotifyToggle } from '../CalendarMoveNotifyToggle'

describe('CalendarMoveNotifyToggle', () => {
  it('reflects the checked state on the switch', () => {
    render(<CalendarMoveNotifyToggle checked onChange={vi.fn()} />)
    expect(screen.getByRole('switch')).toBeChecked()
  })

  it('reflects the unchecked state', () => {
    render(<CalendarMoveNotifyToggle checked={false} onChange={vi.fn()} />)
    expect(screen.getByRole('switch')).not.toBeChecked()
  })

  it('fires onChange with the next value when toggled', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<CalendarMoveNotifyToggle checked onChange={onChange} />)
    await user.click(screen.getByRole('switch'))
    expect(onChange).toHaveBeenCalledWith(false)
  })
})
