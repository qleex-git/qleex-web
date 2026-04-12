import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

import { MoneyKPICard } from '../MoneyKPICard'

describe('MoneyKPICard', () => {
  it('renders title and formatted money value', () => {
    render(<MoneyKPICard title="GMV" kopecks={150000} />)
    expect(screen.getByText('GMV')).toBeInTheDocument()
    // 150000 kopecks = 1500 rubles
    const text = document.body.textContent ?? ''
    expect(text).toMatch(/1[\s\u00a0]?500/)
  })

  it('renders delta badge when provided', () => {
    render(<MoneyKPICard title="Revenue" kopecks={100000} delta={15} />)
    expect(screen.getByText(/15/)).toBeInTheDocument()
  })

  it('renders 0 for zero kopecks', () => {
    render(<MoneyKPICard title="Refunds" kopecks={0} />)
    expect(screen.getByText('Refunds')).toBeInTheDocument()
    const text = document.body.textContent ?? ''
    expect(text).toContain('0')
  })
})
