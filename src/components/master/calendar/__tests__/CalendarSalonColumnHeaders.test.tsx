import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

import { CalendarSalonColumnHeaders } from '../CalendarSalonColumnHeaders'

const columns = [
  { id: 'sm1', displayName: 'Анна', avatarUrl: null, bookingCount: 5, workloadPercent: 45, isUnassigned: false },
  { id: 'sm2', displayName: 'Борис', avatarUrl: null, bookingCount: 3, workloadPercent: 85, isUnassigned: false },
  { id: 'unassigned', displayName: 'Нераспределённые', avatarUrl: null, bookingCount: 2, workloadPercent: null, isUnassigned: true },
]

describe('CalendarSalonColumnHeaders', () => {
  it('renders master names', () => {
    render(<CalendarSalonColumnHeaders columns={columns as never} minColumnWidth={120} />)
    expect(screen.getByText('Анна')).toBeInTheDocument()
    expect(screen.getByText('Борис')).toBeInTheDocument()
  })

  it('renders booking count labels', () => {
    render(<CalendarSalonColumnHeaders columns={columns as never} minColumnWidth={120} />)
    // Counts may be rendered as badges or within text — just verify content present
    const text = document.body.textContent ?? ''
    expect(text).toContain('5')
    expect(text).toContain('3')
  })

  it('renders workload percentages', () => {
    render(<CalendarSalonColumnHeaders columns={columns as never} minColumnWidth={120} />)
    expect(screen.getByText(/45%/)).toBeInTheDocument()
    expect(screen.getByText(/85%/)).toBeInTheDocument()
  })
})
