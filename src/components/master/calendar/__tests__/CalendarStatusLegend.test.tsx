import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

import { CalendarStatusLegend } from '../CalendarStatusLegend'

describe('CalendarStatusLegend', () => {
  it('renders all booking status labels', () => {
    render(<CalendarStatusLegend />)
    expect(screen.getByText('Ожидает')).toBeInTheDocument()
    expect(screen.getByText('Подтверждена')).toBeInTheDocument()
    expect(screen.getByText('Завершена')).toBeInTheDocument()
    expect(screen.getByText('Отменена')).toBeInTheDocument()
  })

  it('renders colored indicator dots', () => {
    const { container } = render(<CalendarStatusLegend />)
    // Each legend item has a small colored dot
    const dots = container.querySelectorAll('[class*="rounded-full"]')
    expect(dots.length).toBeGreaterThanOrEqual(4)
  })
})
