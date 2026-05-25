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
 * Master switch for the phone-MANAGEMENT surface (add / change / revert phone
 * identity on an authenticated account). Independent of [isPhoneAuthEnabled]:
 * a deployment can run management while phone-auth-login is off (email-first
 * cohort attaching a phone for marketing-only notifications).
 *
 * When false:
 *  - `/profile/security` MUST hide the "Добавить телефон" button and the
 *    inline change-flow even if the user happens to have a phone identity.
 *    Without this guard, the button POSTs to a 404 endpoint (controller is
 *    @ConditionalOnProperty-gated server-side).
 *  - `PhoneAddDialog` should never be opened.
 *
 * Review M8: previously the visibility guard was `(user.phone || isPhoneAuthEnabled())`
 * which would surface the management UI even when the management flag is off
 * but the auth flag is on. Both flags now contribute to the guard explicitly.
 *
 * Build-time only (NEXT_PUBLIC_*). Backend toggle is
 * `app.phone.management.enabled`; the two MUST be flipped together.
 */
export function isPhoneManagementEnabled(): boolean {
  return process.env.NEXT_PUBLIC_PHONE_MANAGEMENT_ENABLED === 'true'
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
