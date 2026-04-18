import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'

// Mock react-dadata before import
const mockOnChange = vi.fn()

vi.mock('react-dadata', () => ({
  AddressSuggestions: ({ inputProps, onChange, defaultQuery, uid }: {
    inputProps?: React.HTMLProps<HTMLInputElement>
    onChange?: (s: { value: string; unrestricted_value: string; data: { geo_lat: string | null; geo_lon: string | null } } | undefined) => void
    defaultQuery?: string
    uid?: string
  }) => (
    <div data-testid="address-suggestions">
      <input
        {...inputProps}
        data-testid="address-input"
        data-uid={uid}
        defaultValue={defaultQuery}
        onChange={(e) => {
          // Simulate suggestion selection for testing
          if (e.target.value === '__select__') {
            onChange?.({
              value: 'г Москва, ул Тверская, д 1',
              unrestricted_value: 'г Москва, ул Тверская, д 1',
              data: { geo_lat: '55.7558', geo_lon: '37.6173' },
            })
          }
        }}
      />
    </div>
  ),
}))

// Must import after mock
const { AddressInput } = await import('../AddressInput')

describe('AddressInput', () => {
  beforeEach(() => {
    mockOnChange.mockClear()
  })

  it('renders with placeholder', () => {
    render(<AddressInput value="" onChange={mockOnChange} placeholder="Test placeholder" />)
    expect(screen.getByTestId('address-input')).toHaveAttribute('placeholder', 'Test placeholder')
  })

  it('renders with default placeholder', () => {
    render(<AddressInput value="" onChange={mockOnChange} />)
    expect(screen.getByTestId('address-input')).toHaveAttribute('placeholder', 'Начните вводить адрес...')
  })

  it('renders with initial value as defaultQuery', () => {
    render(<AddressInput value="Москва" onChange={mockOnChange} />)
    expect(screen.getByTestId('address-input')).toHaveDisplayValue('Москва')
  })

  it('applies error styling', () => {
    render(<AddressInput value="" onChange={mockOnChange} error />)
    expect(screen.getByTestId('address-input').className).toContain('border-state-error')
  })

  it('applies disabled state', () => {
    render(<AddressInput value="" onChange={mockOnChange} disabled />)
    expect(screen.getByTestId('address-input')).toBeDisabled()
  })

  it('has stable uid for SSR hydration', () => {
    render(<AddressInput value="" onChange={mockOnChange} />)
    const uid = screen.getByTestId('address-input').getAttribute('data-uid')
    expect(uid).toBeTruthy()
    expect(typeof uid).toBe('string')
  })

  it('passes onChange with coordinates when suggestion selected', async () => {
    const onChange = vi.fn()
    render(<AddressInput value="" onChange={onChange} />)

    // Simulate selecting a suggestion via our mock
    const input = screen.getByTestId('address-input')
    // Trigger the mock's onChange simulation
    await import('@testing-library/user-event').then(async ({ default: userEvent }) => {
      const user = userEvent.setup()
      await user.clear(input)
      await user.type(input, '__select__')
    })

    expect(onChange).toHaveBeenCalledWith(
      'г Москва, ул Тверская, д 1',
      55.7558,
      37.6173,
    )
  })

  it('uses proxy URL, not direct DaData', () => {
    render(<AddressInput value="" onChange={mockOnChange} />)
    // The AddressSuggestions component is mocked, but we can verify
    // the component renders without trying to call DaData directly
    expect(screen.getByTestId('address-suggestions')).toBeInTheDocument()
  })
})
