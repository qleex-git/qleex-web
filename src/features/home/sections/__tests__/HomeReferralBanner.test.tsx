import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { HomeReferralBanner } from '../HomeReferralBanner'
import { CtaBannerSection } from '../CtaBannerSection'
import type { MyReferral } from '@/lib/api/referrals'

const useMyReferralMock = vi.fn()
vi.mock('@/hooks/useReferral', () => ({
  useMyReferral: (...args: unknown[]) => useMyReferralMock(...args),
}))

vi.mock('@/hooks/useHostContext', () => ({ useHostContext: () => 'client' }))

vi.mock('@/components/shared/CrossDomainLink', () => ({
  CrossDomainLink: ({ children, path }: { children: React.ReactNode; path: string }) => (
    <a href={path}>{children}</a>
  ),
}))

const referral = (over: Partial<MyReferral> = {}): MyReferral => ({
  code: 'QLX-ABCD',
  shareUrl: 'https://qleex.com/?ref=QLX-ABCD',
  invitedCount: 0,
  qualifiedCount: 0,
  rewardedCount: 0,
  friendDiscountLabel: '15%',
  rewardDiscountLabel: '500 ₽',
  rewardsSpendable: false,
  rewards: [],
  ...over,
})

beforeEach(() => {
  useMyReferralMock.mockReset()
  useMyReferralMock.mockReturnValue({ data: undefined, isLoading: false, isError: false })
  vi.stubEnv('NEXT_PUBLIC_REFERRAL_ENABLED', 'true')
})

describe('HomeReferralBanner — the honesty contract', () => {
  it('NEVER shows a bare discount while the server says rewards are not spendable', () => {
    render(<HomeReferralBanner data={referral({ rewardsSpendable: false })} />)
    const banner = screen.getByTestId('home-referral-banner')
    // Not one unqualified figure — the banner promises nothing and defers to the page.
    expect(banner.textContent).not.toContain('15%')
    expect(banner.textContent).not.toContain('500')
    expect(banner).toHaveTextContent(/оплат/i)
  })

  it('states the real numbers only when the server says they are spendable', () => {
    render(<HomeReferralBanner data={referral({ rewardsSpendable: true })} />)
    const banner = screen.getByTestId('home-referral-banner')
    expect(banner).toHaveTextContent('15%')
    expect(banner).toHaveTextContent('500 ₽')
  })

  it('links to the destination page that explains the programme', () => {
    render(<HomeReferralBanner data={referral()} />)
    expect(screen.getByTestId('home-referral-cta')).toHaveAttribute('href', '/profile/referrals')
  })

  it('keeps the section heading at h2, matching every other homepage section', () => {
    render(<HomeReferralBanner data={referral()} />)
    expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument()
  })
})

describe('CtaBannerSection — one banner per slot', () => {
  it('shows the master-acquisition CTA to an anonymous visitor and does not enable the referral read', () => {
    render(<CtaBannerSection isAuthenticated={false} />)
    expect(screen.getByRole('heading', { name: 'Вы мастер?' })).toBeInTheDocument()
    expect(screen.queryByTestId('home-referral-banner')).not.toBeInTheDocument()
    expect(useMyReferralMock).toHaveBeenCalledWith(false)
  })

  it('replaces — never stacks — the master CTA with the referral banner for a signed-in visitor', () => {
    useMyReferralMock.mockReturnValue({ data: referral(), isLoading: false, isError: false })
    render(<CtaBannerSection isAuthenticated />)
    expect(screen.getByTestId('home-referral-banner')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Вы мастер?' })).not.toBeInTheDocument()
  })

  it('does not enable the referral read while the flag is dark', () => {
    vi.stubEnv('NEXT_PUBLIC_REFERRAL_ENABLED', 'false')
    useMyReferralMock.mockReturnValue({ data: referral(), isLoading: false, isError: false })
    render(<CtaBannerSection isAuthenticated />)
    expect(screen.getByRole('heading', { name: 'Вы мастер?' })).toBeInTheDocument()
    expect(screen.queryByTestId('home-referral-banner')).not.toBeInTheDocument()
    expect(useMyReferralMock).toHaveBeenCalledWith(false)
  })

  it('falls back to the master CTA when the referral read fails, so the slot is never empty', () => {
    useMyReferralMock.mockReturnValue({ data: undefined, isLoading: false, isError: true })
    render(<CtaBannerSection isAuthenticated />)
    expect(screen.getByRole('heading', { name: 'Вы мастер?' })).toBeInTheDocument()
  })

  it('falls back to the master CTA while the referral read is still in flight', () => {
    useMyReferralMock.mockReturnValue({ data: undefined, isLoading: true, isError: false })
    render(<CtaBannerSection isAuthenticated />)
    expect(screen.getByRole('heading', { name: 'Вы мастер?' })).toBeInTheDocument()
  })
})
