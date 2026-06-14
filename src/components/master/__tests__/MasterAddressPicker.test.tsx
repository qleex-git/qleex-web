import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { AddressSuggestion } from '@/lib/location/geocoding'

// ── Mocks ──────────────────────────────────────────────────────────────
const mockSearch = vi.fn()
const mockReverse = vi.fn()
vi.mock('@/lib/location/geocoding', () => ({
  searchAddress: (...a: unknown[]) => mockSearch(...a),
  reverseGeocode: (...a: unknown[]) => mockReverse(...a),
  isHighConfidence: (s: AddressSuggestion | null) => s?.data?.qc_geo === '0',
  landmarkFromSuggestion: () => undefined,
  formatShortAddress: (s: AddressSuggestion) => s.value,
  ADDRESS_MIN_CHARS: 1,
}))

vi.mock('@/lib/location/geolocation', () => ({
  useCurrentLocation: () => ({ request: vi.fn().mockResolvedValue(null), isRequesting: false }),
}))

// Map stub: exposes buttons to simulate moveEnd (pan) at a given zoom + a tap.
vi.mock('@/components/shared/LazyMapView', () => ({
  LazyMapView: (props: {
    onMoveStart?: () => void
    onMoveEnd?: (c: { lat: number; lng: number }, z: number) => void
    onMapClick?: (lat: number, lng: number) => void
  }) => (
    <div data-testid="map">
      <button type="button" data-testid="pan-house" onClick={() => { props.onMoveStart?.(); props.onMoveEnd?.({ lat: 55.75, lng: 37.61 }, 17) }}>pan-house</button>
      <button type="button" data-testid="pan-far" onClick={() => { props.onMoveStart?.(); props.onMoveEnd?.({ lat: 55.75, lng: 37.61 }, 12) }}>pan-far</button>
    </div>
  ),
}))

const { MasterAddressPicker } = await import('../MasterAddressPicker')

beforeEach(() => {
  mockSearch.mockReset().mockResolvedValue([])
  mockReverse.mockReset()
})

describe('MasterAddressPicker', () => {
  it('does NOT commit on typing — only on «Подтвердить»', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup({ delay: null })
    render(<MasterAddressPicker value="" cityHint="Москва" onChange={onChange} />)

    await user.type(screen.getByRole('combobox'), 'Тверская')
    expect(onChange).not.toHaveBeenCalled() // panning/typing never commits

    await user.click(screen.getByRole('button', { name: /Подтвердить адрес/i }))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0]![0]).toMatchObject({ address: 'Тверская' })
  })

  it('reverse-geocodes on pan at house zoom and the result commits on confirm', async () => {
    mockReverse.mockResolvedValue({ value: 'ул. Тверская, д. 1', data: { qc_geo: '0' } } as AddressSuggestion)
    const onChange = vi.fn()
    const user = userEvent.setup({ delay: null })
    render(<MasterAddressPicker value="" cityHint="Москва" onChange={onChange} />)

    await act(async () => { await user.click(screen.getByTestId('pan-house')) })
    await waitFor(() => expect(mockReverse).toHaveBeenCalled())

    await user.click(screen.getByRole('button', { name: /Подтвердить адрес/i }))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({
      address: 'ул. Тверская, д. 1',
      lat: 55.75,
      lng: 37.61,
      precisionLevel: 'EXACT',
    }))
  })

  it('does NOT reverse-geocode below house zoom (shows the zoom hint)', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup({ delay: null })
    render(<MasterAddressPicker value="" cityHint="Москва" onChange={onChange} />)

    await act(async () => { await user.click(screen.getByTestId('pan-far')) })
    expect(mockReverse).not.toHaveBeenCalled()
    expect(screen.getByText(/Приблизьте карту/i)).toBeInTheDocument()
  })
})
