import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CalendarDensityToggle } from '../CalendarDensityToggle'

describe('CalendarDensityToggle', () => {
  it('marks the active density as pressed', () => {
    render(<CalendarDensityToggle value="compact" onChange={vi.fn()} />)
    expect(screen.getByRole('button', { name: /Компактно/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /Обычно/ })).toHaveAttribute('aria-pressed', 'false')
  })

  it('fires onChange with the picked density', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<CalendarDensityToggle value="normal" onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: /Просторно/ }))
    expect(onChange).toHaveBeenCalledWith('comfortable')
  })
})
