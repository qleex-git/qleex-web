import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

const trackMock = vi.hoisted(() => vi.fn())
const toastSuccessMock = vi.hoisted(() => vi.fn())

vi.mock('@/lib/analytics', () => ({ track: trackMock }))
vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { success: toastSuccessMock, error: vi.fn(), message: vi.fn() }),
}))
// The master arm imports these; the city-supply arm never calls them. Mock so
// the module import needs no QueryClientProvider.
vi.mock('@/hooks/useWaitlist', () => ({
  useWaitlist: () => ({ data: [] }),
  useAddToWaitlist: () => ({ mutate: vi.fn(), isPending: false }),
  useRemoveFromWaitlist: () => ({ mutate: vi.fn(), isPending: false }),
  useClaimWaitlist: () => ({ mutate: vi.fn(), isPending: false }),
}))

import { WaitlistSheet } from '../WaitlistSheet'

describe('WaitlistSheet — city-supply mode', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders the city-supply demand-capture CTA prefilled with city + query', () => {
    render(
      <WaitlistSheet mode="city-supply" open onOpenChange={vi.fn()} cityName="Казань" query="брови" />,
    )
    expect(screen.getByText(/В городе Казань пока нет мастеров/)).toBeInTheDocument()
    expect(screen.getByText(/по запросу «брови»/)).toBeInTheDocument()
    expect(screen.getByTestId('supply-waitlist-notify')).toHaveTextContent('Сообщить, когда появятся мастера')
  })

  it('records the intent (analytics + toast) and closes the sheet on tap', () => {
    const onOpenChange = vi.fn()
    render(
      <WaitlistSheet mode="city-supply" open onOpenChange={onOpenChange} cityName="Казань" query="брови" />,
    )
    fireEvent.click(screen.getByTestId('supply-waitlist-notify'))
    expect(trackMock).toHaveBeenCalledWith('catalog_supply_waitlist_requested', { city: 'Казань', query: 'брови' })
    expect(toastSuccessMock).toHaveBeenCalledTimes(1)
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('omits the query key from analytics when there is no active query', () => {
    render(<WaitlistSheet mode="city-supply" open onOpenChange={vi.fn()} cityName="Сочи" />)
    fireEvent.click(screen.getByTestId('supply-waitlist-notify'))
    expect(trackMock).toHaveBeenCalledWith('catalog_supply_waitlist_requested', { city: 'Сочи' })
  })
})
