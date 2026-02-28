import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { FunnelChart } from '../FunnelChart'
import type { FunnelStep } from '@/types/admin'

const steps: FunnelStep[] = [
  { name: 'page_view', count: 1000, conversionFromPrevious: undefined, conversionFromFirst: 100 },
  { name: 'master_profile_viewed', count: 600, conversionFromPrevious: 60, conversionFromFirst: 60 },
  { name: 'booking_started', count: 200, conversionFromPrevious: 33.3, conversionFromFirst: 20 },
  { name: 'booking_success', count: 50, conversionFromPrevious: 25, conversionFromFirst: 5 },
]

describe('FunnelChart', () => {
  it('renders step labels from STEP_LABELS map', () => {
    render(<FunnelChart steps={steps} />)
    expect(screen.getByText('Просмотр страницы')).toBeInTheDocument()
    expect(screen.getByText('Просмотр мастера')).toBeInTheDocument()
    expect(screen.getByText('Начало записи')).toBeInTheDocument()
    expect(screen.getByText('Запись создана')).toBeInTheDocument()
  })

  it('renders counts for each step', () => {
    render(<FunnelChart steps={steps} />)
    expect(screen.getByText('1000')).toBeInTheDocument()
    expect(screen.getByText('600')).toBeInTheDocument()
    expect(screen.getByText('200')).toBeInTheDocument()
    expect(screen.getByText('50')).toBeInTheDocument()
  })

  it('renders conversion badges for non-first steps', () => {
    render(<FunnelChart steps={steps} />)
    expect(screen.getByText('60.0%')).toBeInTheDocument()
    expect(screen.getByText('33.3%')).toBeInTheDocument()
    expect(screen.getByText('25.0%')).toBeInTheDocument()
  })

  it('uses unknown step name as-is when not in STEP_LABELS', () => {
    const custom: FunnelStep[] = [
      { name: 'custom_step', count: 100, conversionFromPrevious: undefined, conversionFromFirst: 100 },
    ]
    render(<FunnelChart steps={custom} />)
    expect(screen.getByText('custom_step')).toBeInTheDocument()
  })
})
