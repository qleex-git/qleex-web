import type { PaymentMode } from '@/types/api'
import { isPaymentsEnabled } from './payments-enabled'

export function isFullCardEnabled(): boolean {
  return process.env.NEXT_PUBLIC_FULL_CARD_ENABLED === 'true'
}

/** Whether payment mode selector should be shown to the user.
 *  Off in Offline Settlement Mode regardless of FULL_CARD flag. */
export function canSelectPaymentMode(): boolean {
  return isPaymentsEnabled() && isFullCardEnabled()
}

/** Default payment mode when selector is not shown or on initial render.
 *  In Offline Settlement Mode — always DEPOSIT_PLUS_CASH so the booking
 *  mutation never smuggles FULL_CARD to a backend with payments disabled. */
export function getDefaultPaymentMode(): PaymentMode {
  if (!isPaymentsEnabled()) return 'DEPOSIT_PLUS_CASH'
  return isFullCardEnabled() ? 'FULL_CARD' : 'DEPOSIT_PLUS_CASH'
}
