import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'
import { BookingStepDate } from '../BookingStepDate'

vi.mock('@/hooks/usePublicAvailability', () => ({ usePublicAvailability: () => ({ data: [] }) }))
// Master's next free slot — far-future so the relative label is a weekday (not today/tomorrow).
vi.mock('@/hooks/useMasters', () => ({
  useNextSlot: () => ({ data: { startsAt: '2099-06-15T14:00:00Z', endsAt: '2099-06-15T15:00:00Z' } }),
}))

const today = new Date()
const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
// Expected jump date computed the same way the component's toDateStr does (browser-local).
const sd = new Date('2099-06-15T14:00:00Z')
const expectedDate = `${sd.getFullYear()}-${String(sd.getMonth() + 1).padStart(2, '0')}-${String(sd.getDate()).padStart(2, '0')}`

function renderStep(overrides: { onDateChange?: () => void; onNext?: () => void; serviceId?: string } = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc },
      <BookingStepDate
        date=""
        minDate={todayStr}
        masterId="m1"
        serviceId={'serviceId' in overrides ? overrides.serviceId : 's1'}
        formatTime={() => '14:00'}
        onDateChange={overrides.onDateChange ?? vi.fn()}
        onNext={overrides.onNext ?? vi.fn()}
      />,
    ),
  )
}

describe('BookingStepDate — «Ближайшее свободное» pin', () => {
  it('renders the next-slot pin with the (master-tz) time when masterId+serviceId are present', () => {
    renderStep()
    const pin = screen.getByTestId('next-slot-pin')
    expect(pin).toHaveTextContent('Ближайшее свободное')
    expect(pin).toHaveTextContent('14:00')
  })

  it('hides the pin without a serviceId (no duration → no next-slot)', () => {
    renderStep({ serviceId: undefined })
    expect(screen.queryByTestId('next-slot-pin')).not.toBeInTheDocument()
  })

  it('jumps to the slot date and advances on click', async () => {
    const onDateChange = vi.fn()
    const onNext = vi.fn()
    renderStep({ onDateChange, onNext })
    fireEvent.click(screen.getByTestId('next-slot-pin'))
    expect(onDateChange).toHaveBeenCalledWith(expectedDate)
    await waitFor(() => expect(onNext).toHaveBeenCalled())
  })
})
