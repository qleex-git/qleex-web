import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

const trackMock = vi.hoisted(() => vi.fn())
const toastSuccessMock = vi.hoisted(() => vi.fn())
const toastErrorMock = vi.hoisted(() => vi.fn())
const subscribeMock = vi.hoisted(() => vi.fn())

vi.mock('@/lib/analytics', () => ({ track: trackMock }))
vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { success: toastSuccessMock, error: toastErrorMock, message: vi.fn() }),
}))
vi.mock('@/lib/api', () => ({ cityWaitlistApi: { subscribe: subscribeMock } }))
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
    subscribeMock.mockResolvedValue({ data: { data: { subscribed: true } } })
  })

  it('renders the city-supply demand-capture CTA prefilled with city + query', () => {
    render(
      <WaitlistSheet mode="city-supply" open onOpenChange={vi.fn()} cityName="Казань" query="брови" />,
    )
    expect(screen.getByText(/В городе Казань пока нет мастеров/)).toBeInTheDocument()
    expect(screen.getByText(/по запросу «брови»/)).toBeInTheDocument()
    expect(screen.getByTestId('supply-waitlist-notify')).toHaveTextContent('Сообщить, когда появятся мастера')
  })

  it('persists demand server-side, records analytics, and closes on tap', async () => {
    const onOpenChange = vi.fn()
    render(
      <WaitlistSheet mode="city-supply" open onOpenChange={onOpenChange} cityName="Казань" query="брови" />,
    )
    fireEvent.click(screen.getByTestId('supply-waitlist-notify'))
    // Analytics fires synchronously; the demand is persisted through the public API.
    expect(trackMock).toHaveBeenCalledWith('catalog_supply_waitlist_requested', { city: 'Казань', query: 'брови' })
    expect(subscribeMock).toHaveBeenCalledWith({ cityName: 'Казань', query: 'брови' })
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(toastSuccessMock).toHaveBeenCalledTimes(1)
  })

  it('omits the query key when there is no active query', async () => {
    render(<WaitlistSheet mode="city-supply" open onOpenChange={vi.fn()} cityName="Сочи" />)
    fireEvent.click(screen.getByTestId('supply-waitlist-notify'))
    expect(trackMock).toHaveBeenCalledWith('catalog_supply_waitlist_requested', { city: 'Сочи' })
    expect(subscribeMock).toHaveBeenCalledWith({ cityName: 'Сочи' })
  })

  it('keeps the sheet open + shows an error toast when the API call fails', async () => {
    subscribeMock.mockRejectedValueOnce(new Error('network'))
    const onOpenChange = vi.fn()
    render(<WaitlistSheet mode="city-supply" open onOpenChange={onOpenChange} cityName="Казань" />)
    fireEvent.click(screen.getByTestId('supply-waitlist-notify'))
    await waitFor(() => expect(toastErrorMock).toHaveBeenCalledTimes(1))
    expect(onOpenChange).not.toHaveBeenCalled()
  })
})
