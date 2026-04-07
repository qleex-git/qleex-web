import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PromoCodeInput } from '../PromoCodeInput'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const mockValidateMutateAsync = vi.fn()
let mockBestPromo: { valid: boolean; code: string; discountRubles: number } | null = null
let mockBestLoading = false

vi.mock('@/hooks/usePromoCode', () => ({
  useValidatePromo: () => ({
    mutateAsync: mockValidateMutateAsync,
    isPending: false,
  }),
  useBestPromo: () => ({
    data: mockBestPromo,
    isLoading: mockBestLoading,
  }),
}))

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>
}

const defaultProps = {
  serviceId: 'svc-1',
  masterId: 'mst-1',
  paymentMode: 'FULL_CARD' as const,
  onApply: vi.fn(),
  onClear: vi.fn(),
}

describe('PromoCodeInput', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockBestPromo = null
    mockBestLoading = false
  })

  it('renders nothing while loading best promo (no checking indicator)', () => {
    mockBestLoading = true
    render(<PromoCodeInput {...defaultProps} />, { wrapper })
    expect(screen.queryByTestId('promo-checking')).not.toBeInTheDocument()
    expect(screen.queryByTestId('promo-suggested')).not.toBeInTheDocument()
  })

  it('shows suggested promo when best is found', () => {
    mockBestPromo = { valid: true, code: 'FRIEND10', discountRubles: 200 }
    render(<PromoCodeInput {...defaultProps} />, { wrapper })
    expect(screen.getByTestId('promo-suggested')).toBeInTheDocument()
    expect(screen.getByText('FRIEND10')).toBeInTheDocument()
    expect(screen.getByText(/200 ₽/)).toBeInTheDocument()
  })

  it('applies suggested promo on button click', async () => {
    mockBestPromo = { valid: true, code: 'FRIEND10', discountRubles: 200 }
    const onApply = vi.fn()
    render(<PromoCodeInput {...defaultProps} onApply={onApply} />, { wrapper })
    await userEvent.click(screen.getByTestId('promo-apply-suggested'))
    expect(onApply).toHaveBeenCalledWith('FRIEND10', 200)
    expect(screen.getByTestId('promo-applied')).toBeInTheDocument()
  })

  it('shows manual input when no best promo', () => {
    mockBestPromo = null
    render(<PromoCodeInput {...defaultProps} />, { wrapper })
    expect(screen.getByTestId('promo-manual')).toBeInTheDocument()
    expect(screen.getByTestId('promo-input')).toBeInTheDocument()
  })

  it('validates manual code on button click', async () => {
    mockBestPromo = null
    mockValidateMutateAsync.mockResolvedValue({
      valid: true,
      code: 'MANUAL20',
      discountRubles: 400,
    })
    const onApply = vi.fn()
    render(<PromoCodeInput {...defaultProps} onApply={onApply} />, { wrapper })

    await userEvent.type(screen.getByTestId('promo-input'), 'manual20')
    await userEvent.click(screen.getByTestId('promo-apply-btn'))

    expect(mockValidateMutateAsync).toHaveBeenCalledWith({
      code: 'MANUAL20',
      serviceId: 'svc-1',
      masterId: 'mst-1',
      paymentMode: 'FULL_CARD',
    })
    expect(onApply).toHaveBeenCalledWith('MANUAL20', 400)
  })

  it('shows error for invalid manual code', async () => {
    mockBestPromo = null
    mockValidateMutateAsync.mockResolvedValue({
      valid: false,
      code: 'BAD',
      reasonCode: 'EXPIRED',
    })
    render(<PromoCodeInput {...defaultProps} />, { wrapper })

    await userEvent.type(screen.getByTestId('promo-input'), 'BAD')
    await userEvent.click(screen.getByTestId('promo-apply-btn'))

    expect(screen.getByTestId('promo-error')).toHaveTextContent('Промокод истёк')
  })

  it('removes applied promo and shows manual input', async () => {
    mockBestPromo = { valid: true, code: 'FRIEND10', discountRubles: 200 }
    const onClear = vi.fn()
    render(<PromoCodeInput {...defaultProps} onClear={onClear} />, { wrapper })

    await userEvent.click(screen.getByTestId('promo-apply-suggested'))
    expect(screen.getByTestId('promo-applied')).toBeInTheDocument()

    await userEvent.click(screen.getByTestId('promo-remove'))
    expect(onClear).toHaveBeenCalled()
    expect(screen.getByTestId('promo-manual')).toBeInTheDocument()
  })

  it('renders nothing for DEPOSIT_PLUS_CASH', () => {
    const { container } = render(
      <PromoCodeInput {...defaultProps} paymentMode="DEPOSIT_PLUS_CASH" />,
      { wrapper },
    )
    expect(container.firstChild).toBeNull()
  })

  it('submit on Enter key', async () => {
    mockBestPromo = null
    mockValidateMutateAsync.mockResolvedValue({
      valid: true,
      code: 'ENTER10',
      discountRubles: 100,
    })
    const onApply = vi.fn()
    render(<PromoCodeInput {...defaultProps} onApply={onApply} />, { wrapper })

    const input = screen.getByTestId('promo-input')
    await userEvent.type(input, 'ENTER10{Enter}')

    expect(mockValidateMutateAsync).toHaveBeenCalled()
    expect(onApply).toHaveBeenCalledWith('ENTER10', 100)
  })

  it('apply button disabled when input empty', () => {
    mockBestPromo = null
    render(<PromoCodeInput {...defaultProps} />, { wrapper })
    expect(screen.getByTestId('promo-apply-btn')).toBeDisabled()
  })

  it('converts input to uppercase', async () => {
    mockBestPromo = null
    render(<PromoCodeInput {...defaultProps} />, { wrapper })

    await userEvent.type(screen.getByTestId('promo-input'), 'lower')
    expect(screen.getByTestId('promo-input')).toHaveValue('LOWER')
  })
})
