import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

// Mock the authenticated geocoding helper (the working Bearer proxy path).
const mockSearchAddress = vi.fn()
const mockSearchHouses = vi.fn()
vi.mock('@/lib/location/geocoding', () => ({
  searchAddress: (...args: unknown[]) => mockSearchAddress(...args),
  searchHouses: (...args: unknown[]) => mockSearchHouses(...args),
  isStreetLevel: (s: { data?: { house?: string } }) => !s.data?.house,
  ADDRESS_MIN_CHARS: 1,
  formatShortAddress: (s: { value: string }) => s.value,
}))

const { AddressInput } = await import('../AddressInput')

const TVERSKAYA = {
  value: 'г Москва, ул Тверская, д 1',
  // house-level → commits, with canonical ids forwarded to the upsert
  data: { geo_lat: '55.7558', geo_lon: '37.6173', house: '1', fias_id: 'fias-123', kladr_id: 'kladr-456' },
}

describe('AddressInput', () => {
  beforeEach(() => {
    mockSearchAddress.mockReset()
    mockSearchAddress.mockResolvedValue([])
    mockSearchHouses.mockReset()
    mockSearchHouses.mockResolvedValue([])
  })

  it('renders the combobox with placeholder + ARIA role', () => {
    render(<AddressInput value="" onChange={vi.fn()} placeholder="Test placeholder" />)
    const input = screen.getByRole('combobox')
    expect(input).toHaveAttribute('placeholder', 'Test placeholder')
    expect(input).toHaveAttribute('aria-expanded', 'false')
  })

  it('shows the initial value', () => {
    render(<AddressInput value="Москва" onChange={vi.fn()} />)
    expect(screen.getByRole('combobox')).toHaveDisplayValue('Москва')
  })

  it('applies error styling and disabled state', () => {
    const { rerender } = render(<AddressInput value="" onChange={vi.fn()} error />)
    expect(screen.getByRole('combobox').className).toContain('border-state-error')
    rerender(<AddressInput value="" onChange={vi.fn()} disabled />)
    expect(screen.getByRole('combobox')).toBeDisabled()
  })

  it('fetches suggestions from searchAddress and forwards coordinates on select', async () => {
    mockSearchAddress.mockResolvedValue([TVERSKAYA])
    const onChange = vi.fn()
    const user = userEvent.setup({ delay: null })
    render(<AddressInput value="" onChange={onChange} cityHint="Москва" />)

    await user.type(screen.getByRole('combobox'), 'Тверская')

    // searchAddress was called with the typed query + city bias.
    await waitFor(() => expect(mockSearchAddress).toHaveBeenCalled())
    expect(mockSearchAddress.mock.calls.at(-1)?.[1]).toMatchObject({ locations: [{ city: 'Москва' }] })

    // The suggestion renders as a listbox option; selecting it forwards coords.
    const option = await screen.findByRole('option', { name: TVERSKAYA.value })
    await user.click(option)
    expect(onChange).toHaveBeenLastCalledWith(TVERSKAYA.value, 55.7558, 37.6173, { fiasId: 'fias-123', kladrId: 'kladr-456' })
  })

  it('forwards free text with NO coordinates (manual entry → needs verification)', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup({ delay: null })
    render(<AddressInput value="" onChange={onChange} />)

    await user.type(screen.getByRole('combobox'), 'дом у трёх берёз')

    // Every keystroke forwards text only — last call has no lat/lng.
    const last = onChange.mock.calls.at(-1)
    expect(last?.[0]).toBe('дом у трёх берёз')
    expect(last?.[1]).toBeUndefined()
    expect(last?.[2]).toBeUndefined()
  })

  it('drills down into houses when a STREET is picked (no commit yet)', async () => {
    const STREET = { value: 'г Москва, ул Тверская', data: { geo_lat: '55.76', geo_lon: '37.6' } } // no house → street
    const HOUSE = { value: 'г Москва, ул Тверская, д 5', data: { geo_lat: '55.761', geo_lon: '37.601', house: '5' } }
    mockSearchAddress.mockResolvedValue([STREET])
    mockSearchHouses.mockResolvedValue([HOUSE])
    const onChange = vi.fn()
    const user = userEvent.setup({ delay: null })
    render(<AddressInput value="" onChange={onChange} cityHint="Москва" />)

    await user.type(screen.getByRole('combobox'), 'Тверская')
    const street = await screen.findByRole('option', { name: STREET.value })
    await user.click(street)

    // Street pick → houses fetched, dropdown stays open with the house; only the
    // street text is forwarded (no coords — it's not a final address yet).
    await waitFor(() => expect(mockSearchHouses).toHaveBeenCalled())
    expect(onChange).toHaveBeenLastCalledWith('г Москва, ул Тверская')
    await screen.findByRole('option', { name: HOUSE.value })
  })
})
