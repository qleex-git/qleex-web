import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'
import { StarRatingInput } from '../StarRatingInput'

describe('StarRatingInput', () => {
  it('renders 5 stars', () => {
    render(<StarRatingInput value={3} onChange={vi.fn()} />)
    expect(screen.getByTestId('star-1')).toBeInTheDocument()
    expect(screen.getByTestId('star-5')).toBeInTheDocument()
  })

  it('clicking star calls onChange with value', () => {
    const onChange = vi.fn()
    render(<StarRatingInput value={null} onChange={onChange} />)
    fireEvent.click(screen.getByTestId('star-3'))
    expect(onChange).toHaveBeenCalledWith(3)
  })

  it('clear button calls onChange(null)', () => {
    const onChange = vi.fn()
    render(<StarRatingInput value={4} onChange={onChange} />)
    fireEvent.click(screen.getByTestId('star-clear'))
    expect(onChange).toHaveBeenCalledWith(null)
  })

  it('hides clear button when value is null', () => {
    render(<StarRatingInput value={null} onChange={vi.fn()} />)
    expect(screen.queryByTestId('star-clear')).not.toBeInTheDocument()
  })

  it('readOnly mode does not call onChange', () => {
    const onChange = vi.fn()
    render(<StarRatingInput value={3} onChange={onChange} readOnly />)
    fireEvent.click(screen.getByTestId('star-1'))
    expect(onChange).not.toHaveBeenCalled()
  })
})
