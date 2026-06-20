import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SocialProofChip } from '../SocialProofChip'

// Fixed reference time to keep the activity-window math deterministic.
// Real prod use passes the live `new Date()` — the math is the same.
const NOW = new Date('2026-05-11T12:00:00Z')

describe('SocialProofChip', () => {
  describe('activity signal (highest priority)', () => {
    it('renders "Онлайн" when lastActiveAt within 5 minutes', () => {
      const lastActiveAt = new Date(NOW.getTime() - 2 * 60_000).toISOString()
      render(<SocialProofChip lastActiveAt={lastActiveAt} favoritesCount={0} now={NOW} />)
      expect(screen.getByTestId('social-proof-active')).toHaveTextContent('Онлайн')
    })

    it('renders "Был активен X мин назад" when 5 ≤ diff < 30', () => {
      const lastActiveAt = new Date(NOW.getTime() - 12 * 60_000).toISOString()
      render(<SocialProofChip lastActiveAt={lastActiveAt} favoritesCount={0} now={NOW} />)
      expect(screen.getByTestId('social-proof-active')).toHaveTextContent('Был активен 12 мин назад')
    })

    it('falls back to popularity when lastActiveAt is stale (≥30 min)', () => {
      const lastActiveAt = new Date(NOW.getTime() - 45 * 60_000).toISOString()
      render(<SocialProofChip lastActiveAt={lastActiveAt} favoritesCount={42} now={NOW} />)
      expect(screen.queryByTestId('social-proof-active')).not.toBeInTheDocument()
      expect(screen.getByTestId('social-proof-popular')).toBeInTheDocument()
    })

    it('treats negative diff (future timestamp = clock skew) as not-fresh', () => {
      // Backend clock could be ahead. We don't claim "online from the future".
      const lastActiveAt = new Date(NOW.getTime() + 60_000).toISOString()
      render(<SocialProofChip lastActiveAt={lastActiveAt} favoritesCount={0} now={NOW} />)
      expect(screen.queryByTestId('social-proof-active')).not.toBeInTheDocument()
    })

    it('prefers activity over popularity when both qualify', () => {
      const lastActiveAt = new Date(NOW.getTime() - 1 * 60_000).toISOString()
      render(<SocialProofChip lastActiveAt={lastActiveAt} favoritesCount={500} now={NOW} />)
      expect(screen.getByTestId('social-proof-active')).toBeInTheDocument()
      expect(screen.queryByTestId('social-proof-popular')).not.toBeInTheDocument()
    })
  })

  describe('popularity signal (fallback)', () => {
    it('renders chip when favoritesCount ≥ 10', () => {
      render(<SocialProofChip favoritesCount={42} now={NOW} />)
      expect(screen.getByTestId('social-proof-popular')).toHaveTextContent('В избранном у 42 человек')
    })

    it('does not render below threshold (9 favorites)', () => {
      const { container } = render(<SocialProofChip favoritesCount={9} now={NOW} />)
      expect(container.firstChild).toBeNull()
    })

    it('renders at exact threshold (10)', () => {
      render(<SocialProofChip favoritesCount={10} now={NOW} />)
      expect(screen.getByTestId('social-proof-popular')).toHaveTextContent('10 человек')
    })

    describe('Russian pluralization of "человек"', () => {
      // Threshold ≥10, so we test values from 10 onward. The pluralization
      // rule is the standard quantitative noun rule with "человек" being
      // irregular (gen.pl. = nom.sg.).
      it.each([
        [10, '10 человек'],
        [11, '11 человек'],
        [12, '12 человек'],
        [13, '13 человек'],
        [14, '14 человек'],
        [15, '15 человек'],
        [20, '20 человек'],
        [21, '21 человек'],     // last=1, not 11 → нет 'а'
        [22, '22 человека'],    // last=2 → 'а'
        [23, '23 человека'],
        [24, '24 человека'],
        [25, '25 человек'],
        [101, '101 человек'],
        [111, '111 человек'],
        [122, '122 человека'],
      ])('renders %d as "%s"', (n, expected) => {
        render(<SocialProofChip favoritesCount={n} now={NOW} />)
        expect(screen.getByTestId('social-proof-popular')).toHaveTextContent(expected)
      })
    })
  })

  describe('demand signal (bookings last 30d)', () => {
    it('renders "N записей за месяц" when bookingsLast30d ≥ 5', () => {
      render(<SocialProofChip favoritesCount={0} bookingsLast30d={8} now={NOW} />)
      expect(screen.getByTestId('social-proof-demand')).toHaveTextContent('8 записей за месяц')
    })

    it('does not render below threshold (4)', () => {
      const { container } = render(<SocialProofChip favoritesCount={0} bookingsLast30d={4} now={NOW} />)
      expect(container.firstChild).toBeNull()
    })

    it('ranks above popularity but below live activity', () => {
      // demand beats favorites
      render(<SocialProofChip favoritesCount={50} bookingsLast30d={9} now={NOW} />)
      expect(screen.getByTestId('social-proof-demand')).toBeInTheDocument()
      expect(screen.queryByTestId('social-proof-popular')).not.toBeInTheDocument()
    })

    it.each([
      [5, '5 записей'],
      [21, '21 запись'],
      [22, '22 записи'],
      [25, '25 записей'],
    ])('pluralizes %d correctly', (n, expected) => {
      render(<SocialProofChip favoritesCount={0} bookingsLast30d={n} now={NOW} />)
      expect(screen.getByTestId('social-proof-demand')).toHaveTextContent(expected)
    })
  })

  describe('responsiveness signal (lowest priority)', () => {
    it('renders bucketed "Обычно отвечает в течение часа" when ≤ 60 min', () => {
      render(<SocialProofChip favoritesCount={0} avgResponseMinutes={30} now={NOW} />)
      expect(screen.getByTestId('social-proof-fast')).toHaveTextContent('Обычно отвечает в течение часа')
    })

    it('prefers chatResponseMinutes over avgResponseMinutes', () => {
      // confirm-latency is slow (90, would suppress) but chat-reply is fast → chip shows.
      render(<SocialProofChip favoritesCount={0} avgResponseMinutes={90} chatResponseMinutes={20} now={NOW} />)
      expect(screen.getByTestId('social-proof-fast')).toHaveTextContent('в течение часа')
    })

    it('does not render above 60 min', () => {
      const { container } = render(<SocialProofChip favoritesCount={0} avgResponseMinutes={90} now={NOW} />)
      expect(container.firstChild).toBeNull()
    })

    it('yields to demand when both qualify', () => {
      render(<SocialProofChip favoritesCount={0} bookingsLast30d={6} avgResponseMinutes={10} now={NOW} />)
      expect(screen.getByTestId('social-proof-demand')).toBeInTheDocument()
      expect(screen.queryByTestId('social-proof-fast')).not.toBeInTheDocument()
    })
  })

  describe('no-op cases', () => {
    it('renders nothing when no signals qualify', () => {
      const { container } = render(<SocialProofChip favoritesCount={3} now={NOW} />)
      expect(container.firstChild).toBeNull()
    })

    it('renders nothing when lastActiveAt undefined and favorites < 10', () => {
      const { container } = render(<SocialProofChip favoritesCount={0} now={NOW} />)
      expect(container.firstChild).toBeNull()
    })

    it('defaults `now` to runtime clock when not provided', () => {
      // Just verifies no crash without `now`. Behaviour with live clock
      // is exercised by the integration test in MasterCard.test.tsx.
      const lastActiveAt = new Date(Date.now() - 1 * 60_000).toISOString()
      const { container } = render(<SocialProofChip lastActiveAt={lastActiveAt} favoritesCount={0} />)
      expect(container.firstChild).not.toBeNull()
    })
  })
})
