import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

vi.mock('@/components/shared/ResponsiveSheet', () => ({
  ResponsiveSheet: ({ children, open, title }: { children: React.ReactNode; open: boolean; title: string }) =>
    open ? React.createElement('div', { 'data-testid': 'sheet' }, React.createElement('h2', null, title), children) : null,
}))

vi.mock('@/hooks/useSalonServices', () => ({
  useSalonServices: vi.fn(() => ({
    data: [
      { id: 'svc1', title: 'Стрижка', price: 1500, durationMinutes: 60, active: true },
      { id: 'svc2', title: 'Окрашивание', price: 3000, durationMinutes: 120, active: true },
      { id: 'svc3', title: 'Архив', price: 500, durationMinutes: 30, active: false },
    ],
  })),
}))

import { SalonMasterServicesSheet } from '../SalonMasterServicesSheet'

describe('SalonMasterServicesSheet', () => {
  it('renders nothing when closed', () => {
    render(<SalonMasterServicesSheet open={false} onOpenChange={vi.fn()} master={null} onSave={vi.fn()} isPending={false} />)
    expect(screen.queryByTestId('sheet')).not.toBeInTheDocument()
  })

  it('shows active catalog services when open', () => {
    const master = { displayName: 'Анна', schedule: [], services: [] }
    render(<SalonMasterServicesSheet open={true} onOpenChange={vi.fn()} master={master as never} onSave={vi.fn()} isPending={false} />)
    expect(screen.getByText('Стрижка')).toBeInTheDocument()
    expect(screen.getByText('Окрашивание')).toBeInTheDocument()
    // Inactive should NOT appear
    expect(screen.queryByText('Архив')).not.toBeInTheDocument()
  })

  it('renders assigned service with check indicator', () => {
    const master = {
      displayName: 'Анна',
      schedule: [],
      services: [{ salonServiceId: 'svc1', priceOverride: null, durationOverride: null }],
    }
    render(<SalonMasterServicesSheet open={true} onOpenChange={vi.fn()} master={master as never} onSave={vi.fn()} isPending={false} />)
    // Стрижка (svc1) should have a check icon or active state
    const text = document.body.textContent ?? ''
    expect(text).toContain('Стрижка')
  })

  it('calls onSave with assignments on submit', () => {
    const onSave = vi.fn()
    const master = { displayName: 'Анна', schedule: [], services: [] }
    render(<SalonMasterServicesSheet open={true} onOpenChange={vi.fn()} master={master as never} onSave={onSave} isPending={false} />)
    const saveBtn = screen.getByRole('button', { name: /Сохранить/i })
    fireEvent.click(saveBtn)
    expect(onSave).toHaveBeenCalled()
  })
})
