import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { MyReferral } from '@/lib/api/referrals'

const mocks = vi.hoisted(() => ({
  referralEnabled: true,
  notFound: vi.fn(() => { throw new Error('NEXT_NOT_FOUND') }),
  data: undefined as MyReferral | undefined,
  isLoading: false,
  isError: false,
}))

vi.mock('@/hooks/useRequireAuth', () => ({ useRequireAuth: () => true }))
vi.mock('@/lib/features', () => ({ isReferralEnabled: () => mocks.referralEnabled }))
vi.mock('next/navigation', () => ({ notFound: mocks.notFound, useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/hooks/useReferral', () => ({
  useMyReferral: () => ({ data: mocks.data, isLoading: mocks.isLoading, isError: mocks.isError }),
}))
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))

import ReferralsPage from '../page'

const BASE: MyReferral = {
  code: 'ANNA7X',
  shareUrl: 'https://qleex.com/?ref=ANNA7X',
  invitedCount: 3,
  qualifiedCount: 2,
  rewardedCount: 1,
  friendDiscountLabel: '10%',
  rewardDiscountLabel: '15%',
  rewardsSpendable: false,
  rewards: [],
}

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>
}

describe('ReferralsPage', () => {
  beforeEach(() => {
    mocks.referralEnabled = true
    mocks.isLoading = false
    mocks.isError = false
    mocks.data = { ...BASE }
    mocks.notFound.mockClear()
  })

  it('404s when the referral flag is off', () => {
    mocks.referralEnabled = false
    expect(() => render(<ReferralsPage />, { wrapper })).toThrow('NEXT_NOT_FOUND')
    expect(mocks.notFound).toHaveBeenCalled()
  })

  it('shows the personal invite code and the share link', () => {
    render(<ReferralsPage />, { wrapper })
    expect(screen.getByTestId('referral-code')).toHaveTextContent('ANNA7X')
    expect(screen.getByTestId('referral-share-card')).toBeInTheDocument()
  })

  it('shows invited / qualified / rewarded counts', () => {
    render(<ReferralsPage />, { wrapper })
    expect(screen.getByTestId('referral-stat-invited')).toHaveTextContent('3')
    expect(screen.getByTestId('referral-stat-qualified')).toHaveTextContent('2')
    expect(screen.getByTestId('referral-stat-rewarded')).toHaveTextContent('1')
  })

  // ── Honesty: the reward exists but cannot be spent until the payments rail is live.
  it('states the reward is not spendable yet, driven by server truth', () => {
    mocks.data = { ...BASE, rewardsSpendable: false }
    render(<ReferralsPage />, { wrapper })
    const notice = screen.getByTestId('referral-not-spendable')
    expect(notice).toBeInTheDocument()
    expect(notice.textContent).toMatch(/активируется вместе с оплатой картой/i)
  })

  it('drops the caveat when the server says rewards ARE spendable', () => {
    mocks.data = { ...BASE, rewardsSpendable: true }
    render(<ReferralsPage />, { wrapper })
    expect(screen.queryByTestId('referral-not-spendable')).not.toBeInTheDocument()
  })

  it('never renders a bare percentage promise while rewards are not spendable', () => {
    mocks.data = {
      ...BASE,
      rewardsSpendable: false,
      rewards: [{ code: 'RWD1', discountLabel: '15%', validUntil: null, spendable: false }],
    }
    render(<ReferralsPage />, { wrapper })
    const reward = screen.getByTestId('referral-reward-RWD1')
    expect(reward.textContent).toContain('15%')
    // The percentage may only appear alongside the honest "not yet usable" marker.
    expect(reward.textContent).toMatch(/пока нельзя потратить|активируется вместе с оплатой картой/i)
  })

  it('shows an empty rewards state instead of an imaginary reward', () => {
    mocks.data = { ...BASE, rewards: [] }
    render(<ReferralsPage />, { wrapper })
    expect(screen.getByTestId('referral-rewards-empty')).toBeInTheDocument()
  })

  it('renders a loading skeleton', () => {
    mocks.isLoading = true
    mocks.data = undefined
    render(<ReferralsPage />, { wrapper })
    expect(screen.getByTestId('referral-skeleton')).toBeInTheDocument()
  })

  it('renders an error state', () => {
    mocks.isError = true
    mocks.data = undefined
    render(<ReferralsPage />, { wrapper })
    expect(screen.getByTestId('referral-error')).toBeInTheDocument()
  })
})
