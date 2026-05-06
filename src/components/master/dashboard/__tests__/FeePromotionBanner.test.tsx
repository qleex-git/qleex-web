import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { FeePromotionBanner } from '../FeePromotionBanner'
import type { FeeStatus } from '@/types/api'

function status(daysRemaining: number | null | undefined, platformFee = 5): FeeStatus {
  return {
    platformFeePercent: platformFee,
    feePromotionEndsAt: daysRemaining
      ? new Date(Date.now() + daysRemaining * 86_400_000).toISOString()
      : undefined,
    effectivePercent: daysRemaining && daysRemaining > 0 ? 0 : platformFee,
    daysRemaining: daysRemaining ?? undefined,
  }
}

describe('FeePromotionBanner', () => {
  it('renders neutral banner with calendar pluralization (>7d)', () => {
    render(<FeePromotionBanner status={status(45)} />)
    expect(screen.getByTestId('fee-promotion-banner')).toBeInTheDocument()
    expect(screen.getByText(/Промо-период активен/)).toBeInTheDocument()
    expect(screen.getByText(/Осталось 45 дней/)).toBeInTheDocument()
  })

  it('renders amber warning when ≤7 days remain', () => {
    render(<FeePromotionBanner status={status(3)} />)
    expect(screen.getByTestId('fee-promotion-banner-warning')).toBeInTheDocument()
    expect(screen.getByText(/через 3 дня/)).toBeInTheDocument()
  })

  it('renders nothing when promo expired (daysRemaining = 0)', () => {
    const { container } = render(<FeePromotionBanner status={status(0)} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('renders nothing for Founding lifetime master (no deadline)', () => {
    const { container } = render(<FeePromotionBanner status={status(null)} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('renders nothing when status is undefined (loading state)', () => {
    const { container } = render(<FeePromotionBanner status={undefined} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('uses correct singular form for 1 day', () => {
    render(<FeePromotionBanner status={status(1)} />)
    expect(screen.getByText(/через 1 день/)).toBeInTheDocument()
  })

  it('uses singular form for 21 days (mod10=1, mod100=21 — not 11)', () => {
    render(<FeePromotionBanner status={status(21)} />)
    expect(screen.getByText(/Осталось 21 день/)).toBeInTheDocument()
  })

  it('day=7 still amber (boundary inclusive — last warning day)', () => {
    render(<FeePromotionBanner status={status(7)} />)
    expect(screen.getByTestId('fee-promotion-banner-warning')).toBeInTheDocument()
  })

  it('day=8 first neutral day (off-by-one guard)', () => {
    render(<FeePromotionBanner status={status(8)} />)
    expect(screen.getByTestId('fee-promotion-banner')).toBeInTheDocument()
  })

  it('shows post-promo rate from platformFeePercent', () => {
    render(<FeePromotionBanner status={status(2, 7.5)} />)
    expect(screen.getByText(/стандартные 7\.5%/)).toBeInTheDocument()
  })
})
