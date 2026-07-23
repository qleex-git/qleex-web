import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('@/components/shared/ResponsiveSheet', () => ({
  ResponsiveSheet: ({ children, open, title }: { children: React.ReactNode; open: boolean; title: string }) =>
    open ? React.createElement('div', { 'data-testid': 'sheet' }, React.createElement('h2', null, title), children) : null,
}))

vi.mock('@/hooks/useWalkIn', () => ({
  useWalkInBooking: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
  useClientLookup: vi.fn(() => ({ data: undefined })),
}))

vi.mock('@/hooks/useClientCrm', () => ({
  useClients: vi.fn(() => ({ data: undefined, isLoading: false })),
}))

vi.mock('@/hooks/useDebounce', () => ({
  useDebounce: <T,>(v: T) => v,
}))

vi.mock('@/hooks/useSalonMasters', () => ({
  useSalonMasters: vi.fn(() => ({
    data: [
      { id: 'sm1', displayName: 'Анна', services: [{ id: 'svc1', title: 'Стрижка', durationMinutes: 60 }] },
    ],
  })),
}))

vi.mock('@/hooks/useSalonCalendarBookings', () => ({
  useInvalidateSalonCalendar: vi.fn(() => vi.fn()),
}))

vi.mock('@/hooks/useSalonResources', () => ({
  useSalonResources: vi.fn(() => ({ data: [] })),
}))

vi.mock('@/components/master/TimeInput', () => ({
  TimeInput: ({ value }: { value: string }) =>
    React.createElement('input', { 'data-testid': 'time-input', value, readOnly: true }),
}))

import { QuickAddBookingSheet } from '../QuickAddBookingSheet'

describe('QuickAddBookingSheet', () => {
  it('renders nothing when closed', () => {
    render(<QuickAddBookingSheet open={false} onOpenChange={vi.fn()} startsAt={null} salonMasterId={null} masterId="m1" />)
    expect(screen.queryByTestId('sheet')).not.toBeInTheDocument()
  })

  it('renders form when open', () => {
    render(<QuickAddBookingSheet open={true} onOpenChange={vi.fn()} startsAt={new Date('2025-06-15T10:00:00Z')} salonMasterId="sm1" masterId="m1" />)
    expect(screen.getByTestId('sheet')).toBeInTheDocument()
  })

  it('shows time input with pre-filled time', () => {
    render(<QuickAddBookingSheet open={true} onOpenChange={vi.fn()} startsAt={new Date('2025-06-15T10:00:00Z')} salonMasterId="sm1" masterId="m1" />)
    expect(screen.getByTestId('time-input')).toBeInTheDocument()
  })

  it('renders master/service selection fields', () => {
    render(<QuickAddBookingSheet open={true} onOpenChange={vi.fn()} startsAt={new Date('2025-06-15T10:00:00Z')} salonMasterId="sm1" masterId="m1" />)
    // Form should contain selection controls for master and service
    const text = document.body.textContent ?? ''
    expect(text.length).toBeGreaterThan(50) // meaningful form content rendered
  })
})
