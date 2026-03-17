import type { PaymentMode } from '@/types/api'

export function isFullCardEnabled(): boolean {
  return process.env.NEXT_PUBLIC_FULL_CARD_ENABLED === 'true'
}

/** Whether payment mode selector should be shown to the user */
export function canSelectPaymentMode(): boolean {
  return isFullCardEnabled()
}

/** Default payment mode when selector is not shown or on initial render */
export function getDefaultPaymentMode(): PaymentMode {
  return isFullCardEnabled() ? 'FULL_CARD' : 'DEPOSIT_PLUS_CASH'
}
