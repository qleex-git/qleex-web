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

  // M8 — the legend is five short labels; on a phone it must wrap onto a second
  // row instead of scrolling sideways (a scroll container here hides statuses
  // behind an invisible edge and steals horizontal drags from the calendar).
  it('wraps instead of scrolling horizontally', () => {
    const { container } = render(<CalendarStatusLegend />)
    const root = container.firstElementChild as HTMLElement
    expect(root.className).not.toMatch(/overflow-x-auto/)
    expect(root.className).toMatch(/flex-wrap/)
  })

  it('renders colored indicator dots', () => {
    const { container } = render(<CalendarStatusLegend />)
    // Each legend item has a small colored dot
    const dots = container.querySelectorAll('[class*="rounded-full"]')
    expect(dots.length).toBeGreaterThanOrEqual(4)
  })
})
