import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

import { MaxBookingsSelector } from '../MaxBookingsSelector'

describe('MaxBookingsSelector', () => {
  it('renders all preset cap options including "Без лимита"', () => {
    render(<MaxBookingsSelector value={0} onSelect={vi.fn()} />)
    expect(screen.getByText('Без лимита')).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
    expect(screen.getByText('5')).toBeInTheDocument()
    expect(screen.getByText('15')).toBeInTheDocument()
  })

  it('highlights the active cap value', () => {
    render(<MaxBookingsSelector value={5} onSelect={vi.fn()} />)
    const active = screen.getByText('5').closest('button')
    expect(active?.className).toMatch(/bg-primary/)
  })

  it('calls onSelect with the clicked value', () => {
    const onSelect = vi.fn()
    render(<MaxBookingsSelector value={0} onSelect={onSelect} />)
    fireEvent.click(screen.getByText('8'))
    expect(onSelect).toHaveBeenCalledWith(8)
  })

  it('calls onSelect with 0 for "Без лимита"', () => {
    const onSelect = vi.fn()
    render(<MaxBookingsSelector value={5} onSelect={onSelect} />)
    fireEvent.click(screen.getByText('Без лимита'))
    expect(onSelect).toHaveBeenCalledWith(0)
  })
})
