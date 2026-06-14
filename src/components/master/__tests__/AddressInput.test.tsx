import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

// Mock the authenticated geocoding helper (the working Bearer proxy path).
const mockSearchAddress = vi.fn()
vi.mock('@/lib/location/geocoding', () => ({
  searchAddress: (...args: unknown[]) => mockSearchAddress(...args),
  ADDRESS_MIN_CHARS: 1,
  formatShortAddress: (s: { value: string }) => s.value,
}))

const { AddressInput } = await import('../AddressInput')

const TVERSKAYA = {
  value: 'г Москва, ул Тверская, д 1',
  data: { geo_lat: '55.7558', geo_lon: '37.6173' },
}

describe('AddressInput', () => {
  beforeEach(() => {
    mockSearchAddress.mockReset()
    mockSearchAddress.mockResolvedValue([])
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
    expect(onChange).toHaveBeenLastCalledWith(TVERSKAYA.value, 55.7558, 37.6173)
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
})
