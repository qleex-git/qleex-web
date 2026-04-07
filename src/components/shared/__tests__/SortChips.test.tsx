import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { SortChips } from '../SortChips'

describe('SortChips', () => {
  it('renders all 4 sort options', () => {
    render(<SortChips value="DEFAULT" onChange={vi.fn()} />)
    expect(screen.getByText('Лучшие')).toBeInTheDocument()
    expect(screen.getByText('По рейтингу')).toBeInTheDocument()
    expect(screen.getByText('Популярные')).toBeInTheDocument()
    expect(screen.getByText('Новые')).toBeInTheDocument()
  })

  it('highlights active chip', () => {
    render(<SortChips value="RATING" onChange={vi.fn()} />)
    const ratingChip = screen.getByText('По рейтингу')
    expect(ratingChip.className).toContain('bg-foreground')
    const defaultChip = screen.getByText('Лучшие')
    expect(defaultChip.className).toContain('bg-white')
  })

  it('calls onChange with sort value on click', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<SortChips value="DEFAULT" onChange={onChange} />)

    await user.click(screen.getByText('Популярные'))
    expect(onChange).toHaveBeenCalledWith('POPULAR')
  })

  it('calls onChange with DEFAULT when clicking Лучшие', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<SortChips value="RATING" onChange={onChange} />)

    await user.click(screen.getByText('Лучшие'))
    expect(onChange).toHaveBeenCalledWith('DEFAULT')
  })

  // M3 tests
  it('chips have h-11 class', () => {
    render(<SortChips value="DEFAULT" onChange={vi.fn()} />)
    const chip = screen.getByText('Лучшие')
    expect(chip.className).toContain('h-11')
  })

  it('container has scrollbar-none class', () => {
    const { container } = render(<SortChips value="DEFAULT" onChange={vi.fn()} />)
    const wrapper = container.firstElementChild as HTMLElement
    expect(wrapper.className).toContain('scrollbar-none')
  })

  it('chips have role="radio" and aria-checked', () => {
    render(<SortChips value="DEFAULT" onChange={vi.fn()} />)
    const radios = screen.getAllByRole('radio')
    expect(radios.length).toBe(4)

    const defaultRadio = screen.getByText('Лучшие')
    expect(defaultRadio).toHaveAttribute('aria-checked', 'true')

    const ratingRadio = screen.getByText('По рейтингу')
    expect(ratingRadio).toHaveAttribute('aria-checked', 'false')
  })

  // --- DISTANCE sort ---

  it('shows DISTANCE option only when hasGeoOrigin is true', () => {
    render(<SortChips value="DISTANCE" onChange={vi.fn()} hasGeoOrigin />)
    expect(screen.getByText('По расстоянию')).toBeInTheDocument()
    const radios = screen.getAllByRole('radio')
    expect(radios.length).toBe(5)
  })

  it('does not show DISTANCE option when hasGeoOrigin is false', () => {
    render(<SortChips value="DEFAULT" onChange={vi.fn()} hasGeoOrigin={false} />)
    expect(screen.queryByText('По расстоянию')).not.toBeInTheDocument()
    const radios = screen.getAllByRole('radio')
    expect(radios.length).toBe(4)
  })
})
