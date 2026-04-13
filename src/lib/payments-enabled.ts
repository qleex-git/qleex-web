/**
 * Feature flag: payment processing through the platform.
 *
 * When disabled, booking works without deposits/payment, and payment-related
 * UI (saved cards, payouts, tips, promo codes) is hidden.
 *
 * Controlled via NEXT_PUBLIC_PAYMENTS_ENABLED env var (default: false).
 * To re-enable, set NEXT_PUBLIC_PAYMENTS_ENABLED=true and rebuild.
 */
export function isPaymentsEnabled(): boolean {
  return process.env.NEXT_PUBLIC_PAYMENTS_ENABLED === 'true'
}
