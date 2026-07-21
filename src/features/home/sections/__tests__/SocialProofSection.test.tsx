import { describe, it, expect } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'

import {
  SocialProofSection,
  SOCIAL_PROOF_MIN_BOOKINGS,
  SOCIAL_PROOF_MIN_MASTERS,
  SOCIAL_PROOF_MIN_REVIEWS,
} from '../SocialProofSection'
import type { LandingSummary } from '@/lib/api/landing-summary'

/**
 * The strip is fed by the SERVER (nationwide `/public/landings/summary`), passed down
 * as a prop — no client request, no dependency on the public-reviews flag. That flag
 * was the previous source's gate, and when it went dark (2026-07-21) it silently took
 * this strip with it; a prop cannot rot that way.
 */
const summary = (over: Partial<LandingSummary> = {}): LandingSummary =>
  ({
    city: null,
    category: null,
    masterCount: 120,
    serviceCount: 400,
    priceFromRubles: 1000,
    priceMedianRubles: 2000,
    avgRating: 4.86,
    reviewCount: 128,
    topServices: [],
    completedBookingCount: 940,
    hasSupply: true,
    ...over,
  }) as LandingSummary

describe('SocialProofSection', () => {
  it('renders nothing when the server had no summary to give', () => {
    const { container } = render(<SocialProofSection summary={null} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('renders the real counters once every figure clears its threshold', () => {
    render(<SocialProofSection summary={summary()} />)
    expect(screen.getByText('4.9')).toBeInTheDocument()
    expect(screen.getByText(/128\s+отзыв/)).toBeInTheDocument()
    expect(screen.getByText(/120\s+мастер/)).toBeInTheDocument()
  })

  // The reason thresholds exist: /reviews was hidden by product decision because the
  // review volume was not yet convincing. Publishing that same thin number on the busiest
  // page would contradict the decision — a small count is anti-social-proof.
  it('hides the review count below the threshold instead of advertising a thin number', () => {
    render(<SocialProofSection summary={summary({ reviewCount: SOCIAL_PROOF_MIN_REVIEWS - 1 })} />)
    expect(screen.queryByTestId('social-proof-reviews')).not.toBeInTheDocument()
  })

  it('hides the rating when it rests on too few reviews', () => {
    render(<SocialProofSection summary={summary({ reviewCount: SOCIAL_PROOF_MIN_REVIEWS - 1 })} />)
    expect(screen.queryByTestId('social-proof-rating')).not.toBeInTheDocument()
  })

  it('hides the masters count below the threshold', () => {
    render(<SocialProofSection summary={summary({ masterCount: SOCIAL_PROOF_MIN_MASTERS - 1 })} />)
    expect(screen.queryByTestId('social-proof-masters')).not.toBeInTheDocument()
  })

  it('disappears entirely when no chip survives — never an empty bar', () => {
    const { container } = render(
      render(<div />) && (
        <SocialProofSection
          summary={summary({ masterCount: 1, reviewCount: 1, avgRating: 5, completedBookingCount: 1 })}
        />
      ),
    )
    expect(container.querySelector('[aria-label="Qleex в цифрах"]')).toBeNull()
  })

  it('never prints a zero', () => {
    const { container } = render(
      <SocialProofSection
        summary={summary({ masterCount: 0, reviewCount: 0, avgRating: null, completedBookingCount: 0 })}
      />,
    )
    expect(container.textContent ?? '').not.toContain('0')
  })

  it('omits the rating chip when avgRating is null even with enough reviews', () => {
    render(<SocialProofSection summary={summary({ avgRating: null })} />)
    expect(screen.queryByTestId('social-proof-rating')).not.toBeInTheDocument()
    expect(screen.getByText(/128\s+отзыв/)).toBeInTheDocument()
  })

  it('uses RU plural agreement, including the 11-14 exception', () => {
    render(<SocialProofSection summary={summary({ masterCount: 21, reviewCount: 111 })} />)
    expect(screen.getByText(/21\s+мастер$/)).toBeInTheDocument()
    expect(screen.getByText(/111\s+отзывов/)).toBeInTheDocument()
  })

  // ── completed-bookings chip ────────────────────────────────────────────────

  it('renders the completed-visit count with its window spelled out', () => {
    render(<SocialProofSection summary={summary()} />)
    const chip = screen.getByTestId('social-proof-bookings')
    expect(chip.textContent).toMatch(/940\s+записей/)
    // The window is part of the claim. «940 записей» alone reads as all-time.
    expect(chip.textContent).toMatch(/за 3 месяца/)
  })

  it('hides a thin booking count rather than advertising it', () => {
    render(<SocialProofSection summary={summary({ completedBookingCount: SOCIAL_PROOF_MIN_BOOKINGS - 1 })} />)
    expect(screen.queryByTestId('social-proof-bookings')).not.toBeInTheDocument()
    // …while the chips that DO clear their own floors survive independently.
    expect(screen.getByTestId('social-proof-masters')).toBeInTheDocument()
  })

  it('the floor is inclusive', () => {
    render(<SocialProofSection summary={summary({ completedBookingCount: SOCIAL_PROOF_MIN_BOOKINGS })} />)
    expect(screen.getByTestId('social-proof-bookings')).toBeInTheDocument()
  })

  // `null` is the backend's privacy suppression, not a missing field — it must
  // read exactly like "below the floor" and never as «null записей».
  it('renders nothing for an undisclosed count', () => {
    const { container } = render(<SocialProofSection summary={summary({ completedBookingCount: null })} />)
    expect(screen.queryByTestId('social-proof-bookings')).not.toBeInTheDocument()
    expect(container.textContent ?? '').not.toContain('null')
  })

  it('a bookings chip alone is enough to keep the strip alive', () => {
    render(
      <SocialProofSection
        summary={summary({ masterCount: 1, reviewCount: 1, avgRating: null, completedBookingCount: 500 })}
      />,
    )
    expect(screen.getByLabelText('Qleex в цифрах')).toBeInTheDocument()
    expect(screen.getByTestId('social-proof-bookings')).toBeInTheDocument()
    expect(screen.queryByTestId('social-proof-masters')).not.toBeInTheDocument()
  })

  it('uses RU plural agreement for visits too', () => {
    render(<SocialProofSection summary={summary({ completedBookingCount: 101 })} />)
    expect(screen.getByTestId('social-proof-bookings').textContent).toMatch(/101\s+запись/)
    cleanup()
    render(<SocialProofSection summary={summary({ completedBookingCount: 102 })} />)
    expect(screen.getByTestId('social-proof-bookings').textContent).toMatch(/102\s+записи/)
    cleanup()
    render(<SocialProofSection summary={summary({ completedBookingCount: 111 })} />)
    expect(screen.getByTestId('social-proof-bookings').textContent).toMatch(/111\s+записей/)
  })
})
