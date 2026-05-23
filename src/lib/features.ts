import type { PaymentMode } from '@/types/api'
import { isPaymentsEnabled } from './payments-enabled'

export function isFullCardEnabled(): boolean {
  return process.env.NEXT_PUBLIC_FULL_CARD_ENABLED === 'true'
}

/**
 * Master switch for the phone-OTP auth surface. Off by default until the legal
 * entity is registered and an SMS aggregator contract (SMSC.ru etc.) is signed.
 *
 * When false:
 *  - Phone tab is hidden across all 4 auth flows (client / master / admin / support).
 *  - `useAuthFlow` initial mode coerces to 'email'.
 *  - `PhoneInput` is dynamic-imported behind the flag so the dead-code branch
 *    never ships in the /auth bundle.
 *  - Backend `/api/v1/auth/phone/*` returns 404 (driven by the matching
 *    `app.auth.phone.enabled=false` server-side flag). Both layers must move
 *    together — see docs/runbooks/phone-auth-toggle.md.
 *
 * Build-time only (NEXT_PUBLIC_*). Verify deployed value via
 * `GET /api/runtime-config` (returns the flag values baked into the live build).
 */
export function isPhoneAuthEnabled(): boolean {
  return process.env.NEXT_PUBLIC_PHONE_AUTH_ENABLED === 'true'
}

/**
 * Two-stage registration flow: when ON, the identifier screen drops the
 * 5 legal-acceptance checkboxes (replaced by a micro-copy under the submit
 * button), and a new `consent` step appears between `otp` and `name` for
 * new users only. Returning users skip consent entirely.
 *
 * The backend mirror flag is `app.auth.split-consent.enabled`. Both must
 * move together — see `docs/runbooks/auth-consent-split.md`.
 *
 * Build-time only (NEXT_PUBLIC_*). Default OFF.
 */
export function isSplitConsentEnabled(): boolean {
  return process.env.NEXT_PUBLIC_SPLIT_CONSENT_ENABLED === 'true'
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
