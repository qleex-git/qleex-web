import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { KPICard } from '../KPICard'

describe('KPICard', () => {
  it('renders title and value', () => {
    render(<KPICard title="Пользователи" value={150} />)
    expect(screen.getByText('Пользователи')).toBeInTheDocument()
    expect(screen.getByText('150')).toBeInTheDocument()
  })

  it('renders icon when provided', () => {
    render(<KPICard title="Test" value={1} icon={<span data-testid="icon">I</span>} />)
    expect(screen.getByTestId('icon')).toBeInTheDocument()
  })

  it('renders positive delta in green', () => {
    render(<KPICard title="Test" value={1} delta={12.3} />)
    const el = screen.getByText('+12.3%')
    expect(el).toBeInTheDocument()
    expect(el.className).toContain('text-state-success')
  })

  it('renders negative delta in red', () => {
    render(<KPICard title="Test" value={1} delta={-5.7} />)
    const el = screen.getByText('-5.7%')
    expect(el).toBeInTheDocument()
    expect(el.className).toContain('text-state-error')
  })

  it('does not render delta when null', () => {
    render(<KPICard title="Test" value={1} delta={null} />)
    expect(screen.queryByText('%')).not.toBeInTheDocument()
  })
})
