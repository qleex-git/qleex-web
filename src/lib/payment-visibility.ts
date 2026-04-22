import { isPaymentsEnabled } from './payments-enabled'

/**
 * Offline Settlement Mode capability policy.
 *
 * Each flag represents a semantic feature surface, not a UI widget. All derive
 * from NEXT_PUBLIC_PAYMENTS_ENABLED today; split semantically so future work
 * can decouple individual capabilities (e.g. restore promo codes without
 * full payment processing) without re-plumbing call sites.
 */
export const paymentVisibility = {
  /** Master gross revenue / avg check / daily chart / CSV. Always on. */
  revenue: true,

  /** Payment-processing chrome: mode selector, card selector, payment return,
   *  receipt, payment status badges, "Оплатить" buttons. */
  get paymentProcessing() { return isPaymentsEnabled() },

  /** Platform commission numbers on master & admin surfaces. */
  get commission() { return isPaymentsEnabled() },

  /** Payouts: history, settings, bank credentials, tax (ИНН, самозанятый). */
  get payout() { return isPaymentsEnabled() },

  /** Subscription plans (master). */
  get subscription() { return isPaymentsEnabled() },

  /** Service packages (master CRUD + client selector). */
  get packages() { return isPaymentsEnabled() },

  /** Tips (client CTA, master received indicators). */
  get tips() { return isPaymentsEnabled() },

  /** Promo codes (input + inventory). */
  get promoCodes() { return isPaymentsEnabled() },

  /** Gift cards (input + balance deduction). */
  get giftCards() { return isPaymentsEnabled() },
} as const

export const showPaymentProcessingUi = () => paymentVisibility.paymentProcessing
export const showCommissionUi = () => paymentVisibility.commission
export const showPayoutUi = () => paymentVisibility.payout
export const showSubscriptionUi = () => paymentVisibility.subscription
export const showPackagesUi = () => paymentVisibility.packages
export const showTipsUi = () => paymentVisibility.tips
export const showPromoCodesUi = () => paymentVisibility.promoCodes
export const showGiftCardsUi = () => paymentVisibility.giftCards
