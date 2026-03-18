import { describe, it, expect } from 'vitest'
import { getPaymentBreakdown, getPaymentBreakdownLabel } from '../paymentBreakdown'

describe('getPaymentBreakdownLabel with discount', () => {
  it('FULL_CARD with discount shows discounted amount', () => {
    const b = getPaymentBreakdown(2000, 'FULL_CARD')
    const label = getPaymentBreakdownLabel(b, 400)
    expect(label).toContain('1600')
    expect(label).toContain('Скидка 400')
    expect(label).toContain('Списание после визита')
  })

  it('FULL_CARD without discount shows full amount', () => {
    const b = getPaymentBreakdown(2000, 'FULL_CARD')
    const label = getPaymentBreakdownLabel(b)
    expect(label).toContain('2000')
    expect(label).not.toContain('Скидка')
  })

  it('DEPOSIT_PLUS_CASH ignores discount param', () => {
    const b = getPaymentBreakdown(2000, 'DEPOSIT_PLUS_CASH')
    const label = getPaymentBreakdownLabel(b, 400)
    expect(label).not.toContain('Скидка')
    expect(label).toContain('предоплата')
  })

  it('FULL_CARD with zero discount shows no discount text', () => {
    const b = getPaymentBreakdown(2000, 'FULL_CARD')
    const label = getPaymentBreakdownLabel(b, 0)
    expect(label).not.toContain('Скидка')
  })
})
