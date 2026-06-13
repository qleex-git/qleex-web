import { describe, it, expect, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MasterBehavioralBadges } from '../MasterBehavioralBadges'
import { SharedLinkStatsCard } from '../SharedLinkStatsCard'
import { getPromoSlot } from '@/lib/promo-slot'

describe('MasterBehavioralBadges', () => {
  it('renders labels for known badges, ignores unknown', () => {
    render(<MasterBehavioralBadges badges={['responds_fast', 'top_of_week', 'bogus']} />)
    expect(screen.getByText('Быстро отвечает')).toBeInTheDocument()
    expect(screen.getByText('Топ недели')).toBeInTheDocument()
    expect(screen.queryByText('bogus')).not.toBeInTheDocument()
  })

  it('renders nothing when empty/undefined', () => {
    const { container } = render(<MasterBehavioralBadges badges={[]} />)
    expect(container).toBeEmptyDOMElement()
    const { container: c2 } = render(<MasterBehavioralBadges />)
    expect(c2).toBeEmptyDOMElement()
  })
})

describe('SharedLinkStatsCard', () => {
  it('returns nothing for zero/undefined', () => {
    const { container } = render(<SharedLinkStatsCard sharedBookings={0} />)
    expect(container).toBeEmptyDOMElement()
  })

  it.each([
    [1, '1 запись с вашей ссылки'],
    [3, '3 записи с вашей ссылки'],
    [5, '5 записей с вашей ссылки'],
    [21, '21 запись с вашей ссылки'],
  ])('pluralises %i correctly', (n, expected) => {
    render(<SharedLinkStatsCard sharedBookings={n} />)
    expect(screen.getByText(expected)).toBeInTheDocument()
  })
})

describe('getPromoSlot', () => {
  const original = { ...process.env }
  afterEach(() => {
    process.env = { ...original }
  })

  it('is null when disabled (default)', () => {
    delete process.env.NEXT_PUBLIC_PROMO_SLOT_ENABLED
    expect(getPromoSlot()).toBeNull()
  })

  it('is null when enabled but missing title/body', () => {
    process.env.NEXT_PUBLIC_PROMO_SLOT_ENABLED = 'true'
    delete process.env.NEXT_PUBLIC_PROMO_SLOT_TITLE
    expect(getPromoSlot()).toBeNull()
  })

  it('returns content when enabled with title+body', () => {
    process.env.NEXT_PUBLIC_PROMO_SLOT_ENABLED = 'true'
    process.env.NEXT_PUBLIC_PROMO_SLOT_TITLE = 'Скоро онлайн-оплата'
    process.env.NEXT_PUBLIC_PROMO_SLOT_BODY = 'Принимайте платежи прямо в Qleex'
    process.env.NEXT_PUBLIC_PROMO_SLOT_ID = 'payments-2026'
    expect(getPromoSlot()).toEqual({
      id: 'payments-2026',
      title: 'Скоро онлайн-оплата',
      body: 'Принимайте платежи прямо в Qleex',
      cta: undefined,
      href: undefined,
    })
  })
})
