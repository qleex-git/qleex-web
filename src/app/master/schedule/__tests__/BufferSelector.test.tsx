import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

import { BufferSelector } from '../BufferSelector'

describe('BufferSelector', () => {
  it('renders all preset buffer options including "Без перерыва"', () => {
    render(<BufferSelector buffer={0} onSelect={vi.fn()} />)
    expect(screen.getByText('Без перерыва')).toBeInTheDocument()
    expect(screen.getByText('5 мин')).toBeInTheDocument()
    expect(screen.getByText('15 мин')).toBeInTheDocument()
    expect(screen.getByText('30 мин')).toBeInTheDocument()
    expect(screen.getByText('60 мин')).toBeInTheDocument()
  })

  it('highlights the active buffer value', () => {
    render(<BufferSelector buffer={15} onSelect={vi.fn()} />)
    const active = screen.getByText('15 мин').closest('button')
    expect(active?.className).toMatch(/bg-primary/)
  })

  it('calls onSelect with clicked value', () => {
    const onSelect = vi.fn()
    render(<BufferSelector buffer={0} onSelect={onSelect} />)
    fireEvent.click(screen.getByText('30 мин'))
    expect(onSelect).toHaveBeenCalledWith(30)
  })

  it('calls onSelect with 0 for "Без перерыва"', () => {
    const onSelect = vi.fn()
    render(<BufferSelector buffer={15} onSelect={onSelect} />)
    fireEvent.click(screen.getByText('Без перерыва'))
    expect(onSelect).toHaveBeenCalledWith(0)
  })
})
