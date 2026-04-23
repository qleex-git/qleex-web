import { describe, expect, it, beforeEach, vi } from 'vitest'

/**
 * The policy module reads isPaymentsEnabled() via getters that evaluate on
 * each access, so env changes take effect without re-importing. We still
 * stub env explicitly per test to sidestep any module-level caching regression.
 */
async function reloadPolicy() {
  // Force a fresh module graph read so top-level constants (if any) re-evaluate.
  vi.resetModules()
  return await import('../payment-visibility')
}

describe('payment-visibility — Offline Settlement Mode policy', () => {
  beforeEach(() => {
    vi.unstubAllEnvs()
  })

  describe('paymentsEnabled=true (flag on)', () => {
    beforeEach(() => {
      vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', 'true')
    })

    it('revenue is always on', async () => {
      const m = await reloadPolicy()
      expect(m.paymentVisibility.revenue).toBe(true)
    })

    it.each([
      ['paymentProcessing'],
      ['commission'],
      ['payout'],
      ['subscription'],
      ['packages'],
      ['tips'],
      ['promoCodes'],
      ['giftCards'],
    ] as const)('%s flag is true', async (flag) => {
      const m = await reloadPolicy()
      expect(m.paymentVisibility[flag]).toBe(true)
    })

    it.each([
      ['showPaymentProcessingUi'],
      ['showCommissionUi'],
      ['showPayoutUi'],
      ['showSubscriptionUi'],
      ['showPackagesUi'],
      ['showTipsUi'],
      ['showPromoCodesUi'],
      ['showGiftCardsUi'],
    ] as const)('%s() returns true', async (helper) => {
      const m = await reloadPolicy()
      expect(m[helper]()).toBe(true)
    })
  })

  describe('Offline Settlement Mode (flag off / unset / other)', () => {
    it.each([
      ['unset', undefined],
      ['explicit false', 'false'],
      ['empty string', ''],
      ['other value', 'yes'],
    ])('returns false when env is %s', async (_label, value) => {
      if (value === undefined) {
        vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', '')
      } else {
        vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', value)
      }
      const m = await reloadPolicy()
      expect(m.paymentVisibility.paymentProcessing).toBe(false)
      expect(m.paymentVisibility.commission).toBe(false)
      expect(m.paymentVisibility.payout).toBe(false)
      expect(m.paymentVisibility.subscription).toBe(false)
      expect(m.paymentVisibility.packages).toBe(false)
      expect(m.paymentVisibility.tips).toBe(false)
      expect(m.paymentVisibility.promoCodes).toBe(false)
      expect(m.paymentVisibility.giftCards).toBe(false)
    })

    it('revenue stays on even in Offline Mode', async () => {
      vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', 'false')
      const m = await reloadPolicy()
      expect(m.paymentVisibility.revenue).toBe(true)
    })

    it('all show*Ui helpers return false in Offline Mode', async () => {
      vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', 'false')
      const m = await reloadPolicy()
      expect(m.showPaymentProcessingUi()).toBe(false)
      expect(m.showCommissionUi()).toBe(false)
      expect(m.showPayoutUi()).toBe(false)
      expect(m.showSubscriptionUi()).toBe(false)
      expect(m.showPackagesUi()).toBe(false)
      expect(m.showTipsUi()).toBe(false)
      expect(m.showPromoCodesUi()).toBe(false)
      expect(m.showGiftCardsUi()).toBe(false)
    })
  })
})
