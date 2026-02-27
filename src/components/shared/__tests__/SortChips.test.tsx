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
    expect(ratingChip.className).toContain('bg-primary')
    const defaultChip = screen.getByText('Лучшие')
    expect(defaultChip.className).toContain('bg-muted')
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
})
