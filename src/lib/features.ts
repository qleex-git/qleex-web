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

/**
 * Master switch for the Stage-4 identity-management surface (Connected
 * accounts).
 *
 * When false:
 *  - `/profile/security` hides the "Подключённые сервисы" section.
 *  - `<script>` tags for Google Identity Services + AppleID JS NOT loaded
 *    (saves bundle + avoids third-party connections).
 *  - Backend returns 404 on every `/me/identities/*` route via
 *    @ConditionalOnProperty.
 *
 * Build-time only (NEXT_PUBLIC_*). Backend flag is
 * `app.identity.management.enabled`; the two MUST be flipped together.
 *
 * **🚨 2026-05-27 product decision — Google + Apple rows are hidden via
 * `<ConnectedAccountsSection>` provider-filter, but TELEGRAM stays
 * visible.** This `isIdentityManagementEnabled()` flag stays ON so the
 * section renders at all; finer-grained `isOAuthIdentityConnectEnabled()`
 * gates the OAuth rows + SDK script loading. See
 * `memory/identity-management-fe-hidden.md` for the why + re-enablement
 * procedure.
 */
export function isIdentityManagementEnabled(): boolean {
  return process.env.NEXT_PUBLIC_IDENTITY_MANAGEMENT_ENABLED === 'true'
}

/**
 * Sub-flag of [isIdentityManagementEnabled]. Controls whether the
 * Google / Apple OAuth rows render inside the "Подключённые сервисы"
 * section AND whether the GIS + AppleID JS SDK scripts load in
 * `app/layout.tsx`.
 *
 * **Deliberately hardcoded `false` (2026-05-27).** Product decision
 * to ship only the Telegram attach/detach path for now — Google +
 * Apple connect/disconnect remain code-complete but UI-disabled
 * until further notice. The backend `IdentityManagementController`
 * endpoints for OAuth still exist (gated by the broader
 * `app.identity.management.enabled` flag); hiding here is a FE-only
 * concern.
 *
 * Re-enablement is a coordinated change: flip this to env-var-driven
 * (restore the `process.env.NEXT_PUBLIC_OAUTH_IDENTITY_CONNECT_ENABLED`
 * read) AND update the runbook. See
 * `docs/runbooks/identity-management-toggle.md` Section "OAuth-row
 * re-enablement" for the full checklist.
 */
export function isOAuthIdentityConnectEnabled(): boolean {
  return false
}

/** Google OAuth client ID for Google Identity Services SDK. */
export function getGoogleClientId(): string | undefined {
  return process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID
}

/**
 * Master switch for passwordless magic-link sign-in (the "Войти по ссылке на
 * email" option + the /auth/magic landing). CLIENT/MASTER only — the backend
 * 404s on admin/support sub-sites, and the button is host-gated too. email-OTP
 * stays the always-available fallback.
 *
 * Build-time only (NEXT_PUBLIC_*). Backend toggle is `app.auth.magic-link.enabled`;
 * the two MUST be flipped together (backend also exposes it via /api/v1/public/config).
 */
export function isMagicLinkEnabled(): boolean {
  return process.env.NEXT_PUBLIC_MAGIC_LINK_ENABLED === 'true'
}

/** Apple OAuth client ID (Services ID) for AppleID JS SDK. */
export function getAppleClientId(): string | undefined {
  return process.env.NEXT_PUBLIC_APPLE_CLIENT_ID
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
