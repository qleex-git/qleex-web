import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'
import { BookingStepDate } from '../BookingStepDate'

// feature #13 — inject a capped-full day (today) so the fully-booked branch renders.
// Computed INSIDE the factory because vi.mock is hoisted above any outer const (TDZ otherwise).
vi.mock('@/hooks/usePublicAvailability', () => {
  const d = new Date()
  const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  return { usePublicAvailability: () => ({ data: [{ date: ds, status: 'FULLY_BOOKED' }] }) }
})

const today = new Date()
const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

describe('BookingStepDate — fully booked (feature #13)', () => {
  function renderStep() {
    // No masterId → useNextSlot is disabled, but useQuery still needs a client in scope.
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    return render(
      React.createElement(QueryClientProvider, { client: qc },
        <BookingStepDate date="" minDate={todayStr} onDateChange={vi.fn()} onNext={vi.fn()} />,
      ),
    )
  }

  it('shows the «Занято» legend when a day is fully booked', () => {
    renderStep()
    expect(screen.getByText('Занято')).toBeInTheDocument()
  })

  it('renders the fully-booked day as a disabled, labelled cell', () => {
    renderStep()
    const cell = screen.getByLabelText(/всё занято/i)
    expect(cell).toBeDisabled()
    expect(cell).toHaveAttribute('title', 'Всё занято')
  })
})
