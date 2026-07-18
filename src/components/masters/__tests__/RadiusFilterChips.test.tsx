import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RadiusFilterChips } from '../RadiusFilterChips'

describe('RadiusFilterChips', () => {
  const onSelect = vi.fn()

  beforeEach(() => {
    onSelect.mockClear()
  })

  it('renders all radius options including «Рядом»', () => {
    render(<RadiusFilterChips activeRadiusKm={null} onSelect={onSelect} />)
    expect(screen.getByTestId('radius-chips')).toBeInTheDocument()
    expect(screen.getByTestId('radius-chip-null')).toHaveTextContent('Рядом')
    expect(screen.getByTestId('radius-chip-1')).toHaveTextContent('1 км')
    expect(screen.getByTestId('radius-chip-3')).toHaveTextContent('3 км')
    expect(screen.getByTestId('radius-chip-5')).toHaveTextContent('5 км')
    expect(screen.getByTestId('radius-chip-10')).toHaveTextContent('10 км')
  })

  it('highlights «Рядом» when no radius is active', () => {
    render(<RadiusFilterChips activeRadiusKm={null} onSelect={onSelect} />)
    expect(screen.getByTestId('radius-chip-null')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('radius-chip-5')).toHaveAttribute('aria-pressed', 'false')
  })

  it('highlights the active numbered radius', () => {
    render(<RadiusFilterChips activeRadiusKm={5} onSelect={onSelect} />)
    const chip = screen.getByTestId('radius-chip-5')
    expect(chip).toHaveAttribute('aria-pressed', 'true')
    expect(chip.className).toContain('bg-primary')
    expect(screen.getByTestId('radius-chip-null')).toHaveAttribute('aria-pressed', 'false')
  })

  it('calls onSelect with the km value when a numbered chip is clicked', async () => {
    const user = userEvent.setup()
    render(<RadiusFilterChips activeRadiusKm={null} onSelect={onSelect} />)
    await user.click(screen.getByTestId('radius-chip-3'))
    expect(onSelect).toHaveBeenCalledWith(3)
  })

  it('calls onSelect with null when «Рядом» is clicked', async () => {
    const user = userEvent.setup()
    render(<RadiusFilterChips activeRadiusKm={10} onSelect={onSelect} />)
    await user.click(screen.getByTestId('radius-chip-null'))
    expect(onSelect).toHaveBeenCalledWith(null)
  })

  it('does not fire onSelect when disabled', async () => {
    const user = userEvent.setup()
    render(<RadiusFilterChips activeRadiusKm={null} onSelect={onSelect} disabled />)
    const chip = screen.getByTestId('radius-chip-5')
    expect(chip).toBeDisabled()
    await user.click(chip)
    expect(onSelect).not.toHaveBeenCalled()
  })
})
