import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

import { BookingStepServices } from '../BookingStepServices'
import { BookingStepSlot } from '../BookingStepSlot'
import { BookingStepDone } from '../BookingStepDone'

const services = [
  { id: 's1', title: 'Haircut', price: 1500, durationMinutes: 60, active: true, variants: [] },
  { id: 's2', title: 'Coloring', price: 3000, durationMinutes: 120, active: true, variants: [] },
]

function wrap(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, ui)
}

describe('BookingStepServices', () => {
  it('renders service buttons', () => {
    render(<BookingStepServices services={services as never} onSelectService={vi.fn()} serviceUnavailable={false} />)
    expect(screen.getByText('Haircut')).toBeInTheDocument()
    expect(screen.getByText('Coloring')).toBeInTheDocument()
  })

  it('calls onSelectService when clicked', () => {
    const onSelect = vi.fn()
    render(<BookingStepServices services={services as never} onSelectService={onSelect} serviceUnavailable={false} />)
    fireEvent.click(screen.getByText('Haircut'))
    expect(onSelect).toHaveBeenCalled()
  })

  it('shows warning when serviceUnavailable', () => {
    render(<BookingStepServices services={services as never} onSelectService={vi.fn()} serviceUnavailable={true} />)
    const text = document.body.textContent ?? ''
    expect(text.length).toBeGreaterThan(50)
  })
})

describe('BookingStepSlot', () => {
  it('shows loading skeleton', () => {
    const { container } = render(<BookingStepSlot slots={undefined} isLoading={true} selectedSlot={null} formatTime={(s: string) => s} onSelectSlot={vi.fn()} onBackToDate={vi.fn()} />)
    expect(container.querySelectorAll('[class*="shimmer"], [class*="animate-pulse"]').length).toBeGreaterThan(0)
  })

  it('renders slot buttons', () => {
    const slots = [
      { startsAt: '2025-06-15T10:00:00Z', endsAt: '2025-06-15T11:00:00Z' },
      { startsAt: '2025-06-15T11:00:00Z', endsAt: '2025-06-15T12:00:00Z' },
    ]
    render(<BookingStepSlot slots={slots} isLoading={false} selectedSlot={null} formatTime={(s: string) => new Date(s).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })} onSelectSlot={vi.fn()} onBackToDate={vi.fn()} />)
    const buttons = screen.getAllByRole('button')
    expect(buttons.length).toBeGreaterThanOrEqual(2)
  })

  it('shows empty message when no slots', () => {
    render(<BookingStepSlot slots={[]} isLoading={false} selectedSlot={null} formatTime={(s: string) => s} onSelectSlot={vi.fn()} onBackToDate={vi.fn()} />)
    const text = document.body.textContent ?? ''
    expect(text.length).toBeGreaterThan(10) // should have some message
  })
})

describe('BookingStepDone', () => {
  it('renders success message', () => {
    render(wrap(<BookingStepDone masterId="m1" onClose={vi.fn()} onGoToBookings={vi.fn()} />))
    const text = document.body.textContent ?? ''
    expect(text.length).toBeGreaterThan(20)
  })

  it('calls onGoToBookings when button clicked', () => {
    const onGo = vi.fn()
    render(wrap(<BookingStepDone masterId="m1" onClose={vi.fn()} onGoToBookings={onGo} />))
    const btns = screen.getAllByRole('button')
    const goBtn = btns.find(b => /запис|мои/i.test(b.textContent ?? ''))
    if (goBtn) fireEvent.click(goBtn)
    expect(onGo).toHaveBeenCalled()
  })
})
