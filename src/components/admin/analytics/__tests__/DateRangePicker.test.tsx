import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'
import { DateRangePicker } from '../DateRangePicker'

const defaultProps = {
  preset: '30d' as const,
  setPreset: vi.fn(),
  customFrom: '',
  customTo: '',
  setCustomFrom: vi.fn(),
  setCustomTo: vi.fn(),
}

describe('DateRangePicker', () => {
  it('renders 4 preset buttons', () => {
    render(<DateRangePicker {...defaultProps} />)
    expect(screen.getByText('7 дней')).toBeInTheDocument()
    expect(screen.getByText('30 дней')).toBeInTheDocument()
    expect(screen.getByText('90 дней')).toBeInTheDocument()
    expect(screen.getByText('Период')).toBeInTheDocument()
  })

  it('calls setPreset on button click', () => {
    const setPreset = vi.fn()
    render(<DateRangePicker {...defaultProps} setPreset={setPreset} />)
    fireEvent.click(screen.getByText('7 дней'))
    expect(setPreset).toHaveBeenCalledWith('7d')
  })

  it('shows date inputs when preset is custom', () => {
    render(<DateRangePicker {...defaultProps} preset="custom" />)
    const inputs = screen.getAllByDisplayValue('')
    expect(inputs.length).toBeGreaterThanOrEqual(2)
  })

  it('does not show date inputs when preset is not custom', () => {
    const { container } = render(<DateRangePicker {...defaultProps} preset="30d" />)
    expect(container.querySelectorAll('input[type="date"]').length).toBe(0)
  })
})
