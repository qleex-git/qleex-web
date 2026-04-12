import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

import { AnalyticsCard } from '../AnalyticsCard'

describe('AnalyticsCard', () => {
  it('renders title', () => {
    render(<AnalyticsCard title="Выручка">Content</AnalyticsCard>)
    expect(screen.getByText('Выручка')).toBeInTheDocument()
  })

  it('renders subtitle when provided', () => {
    render(<AnalyticsCard title="Выручка" subtitle="За последние 30 дней">Content</AnalyticsCard>)
    expect(screen.getByText('За последние 30 дней')).toBeInTheDocument()
  })

  it('renders children', () => {
    render(<AnalyticsCard title="Test"><div data-testid="child">Chart</div></AnalyticsCard>)
    expect(screen.getByTestId('child')).toBeInTheDocument()
  })
})
