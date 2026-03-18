import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import PromoCodesPage from '../page'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { UserPromoCode } from '@/types/api'

let mockCodes: UserPromoCode[] = []
let mockLoading = false

vi.mock('@/hooks/useRequireAuth', () => ({
  useRequireAuth: () => true,
}))

vi.mock('@/hooks/usePromoCode', () => ({
  useMyPromoCodes: () => ({
    data: mockCodes,
    isLoading: mockLoading,
  }),
}))

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>
}

describe('PromoCodesPage', () => {
  beforeEach(() => {
    mockCodes = []
    mockLoading = false
  })

  it('shows empty state when no codes', () => {
    render(<PromoCodesPage />, { wrapper })
    expect(screen.getByTestId('promo-empty')).toBeInTheDocument()
  })

  it('renders promo code cards', () => {
    mockCodes = [
      {
        id: 'c1',
        code: 'FRIEND10',
        type: 'REFERRAL_FRIEND',
        typeLabel: 'Персональный',
        discountLabel: '10%',
        minOrderRubles: 1000,
        validUntil: undefined,
        usedAt: undefined,
        availability: 'active',
        canApplyNow: true,
      },
      {
        id: 'c2',
        code: 'SUMMER500',
        type: 'MARKETING',
        typeLabel: 'Акция',
        discountLabel: '500 ₽',
        minOrderRubles: 2000,
        validUntil: '2026-06-01T00:00:00Z',
        usedAt: '2026-03-15T10:00:00Z',
        availability: 'used',
        canApplyNow: false,
      },
    ]
    render(<PromoCodesPage />, { wrapper })
    expect(screen.getByTestId('promo-card-c1')).toBeInTheDocument()
    expect(screen.getByTestId('promo-card-c2')).toBeInTheDocument()
    expect(screen.getByText('FRIEND10')).toBeInTheDocument()
    expect(screen.getByText('SUMMER500')).toBeInTheDocument()
    expect(screen.getByText('Персональный')).toBeInTheDocument()
    expect(screen.getByText('Акция')).toBeInTheDocument()
  })

  it('copy button copies code', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { clipboard: { writeText } })

    mockCodes = [
      {
        id: 'c1', code: 'COPY_ME', type: 'MARKETING', typeLabel: 'Акция',
        discountLabel: '20%', minOrderRubles: 0, availability: 'active', canApplyNow: true,
      },
    ]
    render(<PromoCodesPage />, { wrapper })
    await userEvent.click(screen.getByTestId('promo-copy-c1'))
    expect(writeText).toHaveBeenCalledWith('COPY_ME')
  })

  it('shows used date for used codes', () => {
    mockCodes = [
      {
        id: 'c1', code: 'USED_CODE', type: 'REFERRAL_FRIEND', typeLabel: 'Персональный',
        discountLabel: '10%', minOrderRubles: 0,
        usedAt: '2026-03-15T10:00:00Z', availability: 'used', canApplyNow: false,
      },
    ]
    render(<PromoCodesPage />, { wrapper })
    expect(screen.getByText(/Использован/)).toBeInTheDocument()
  })

  it('used codes have muted styling', () => {
    mockCodes = [
      {
        id: 'c1', code: 'USED', type: 'MARKETING', typeLabel: 'Акция',
        discountLabel: '10%', minOrderRubles: 0, availability: 'used', canApplyNow: false,
      },
    ]
    render(<PromoCodesPage />, { wrapper })
    const card = screen.getByTestId('promo-card-c1')
    expect(card.className).toContain('opacity-70')
  })
})
