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
 * Master switch for the email-management surface (add email / change email in
 * `/profile/security`), mirroring the backend `app.email.management.enabled`.
 *
 * Why it exists (prod audit 2026-07-29): the backend flag is a documented
 * Phase-0 gate — OFF in prod until the pre-flip checklist in
 * `docs/runbooks/email-management-flag.md` is satisfied — and
 * `EmailManagementController` is `@ConditionalOnProperty`, so every
 * `/api/v1/app/me/email/*` route returns 404 while it is off. The frontend had
 * shipped the Phase-1 UI with NO gate at all, so «Добавить email» / «Изменить
 * email» were live buttons pointing at endpoints that do not exist.
 *
 * Not a guard for the BOOKING flow's `EmailAddDialog`: that one opens only in
 * response to the backend's own `EMAIL_REQUIRED_FOR_BOOKING` error, so it is
 * already impossible to reach while the surface is off.
 *
 * Build-time only (NEXT_PUBLIC_*). Backend toggle is
 * `app.email.management.enabled`; the two MUST be flipped together.
 */
export function isEmailManagementEnabled(): boolean {
  return process.env.NEXT_PUBLIC_EMAIL_MANAGEMENT_ENABLED === 'true'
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
 * This is only the *section* master switch. Which provider rows actually
 * render inside `<ConnectedAccountsSection>` is decided by two finer-grained
 * top-level flags:
 *  - `isOAuthIdentityConnectEnabled()` — Google + Apple rows + SDK scripts
 *    (hidden by the 2026-05-27 product decision);
 *  - `isTelegramAuthEnabled()` — the Telegram row (also off by default).
 * If both are off the section has nothing to show and renders `null`, even
 * when this master switch is ON. See `memory/identity-management-fe-hidden.md`
 * for the why + re-enablement procedure.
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
 * Env-driven, **default OFF**. The 2026-05-27 product decision to ship
 * only the Telegram attach/detach path keeps this unset → `false`, so
 * Google + Apple connect/disconnect stay code-complete but UI-disabled
 * until the env var is flipped. The backend `IdentityManagementController`
 * OAuth endpoints still exist (gated by the broader
 * `app.identity.management.enabled` flag); hiding here is a FE-only
 * concern.
 *
 * Re-enablement: set `NEXT_PUBLIC_OAUTH_IDENTITY_CONNECT_ENABLED=true`
 * AND update the runbook. See
 * `docs/runbooks/identity-management-toggle.md` Section "OAuth-row
 * re-enablement" for the full checklist.
 *
 * Build-time only (NEXT_PUBLIC_*).
 */
export function isOAuthIdentityConnectEnabled(): boolean {
  return process.env.NEXT_PUBLIC_OAUTH_IDENTITY_CONNECT_ENABLED === 'true'
}

/**
 * Единый рубильник Telegram-входа и Telegram-привязки в обычном веб-FE.
 * Гасит: кнопку «Войти через Telegram» в модалке авторизации (AuthSheet),
 * CTA «Открыть Telegram-бот» на главной (HeroSection) и строку Telegram в
 * «Подключённые сервисы» (ConnectedAccountsSection).
 *
 * НЕ затрагивает авто-вход внутри Telegram Mini App (loginTelegram по
 * initData) и канал Telegram-уведомлений — это отдельные подсистемы.
 *
 * Build-time only (NEXT_PUBLIC_*), default OFF. Бэкенд `/auth/telegram*` и
 * `/me/identities/connect/telegram` остаются доступными — скрытие чисто FE.
 */
export function isTelegramAuthEnabled(): boolean {
  return process.env.NEXT_PUBLIC_TELEGRAM_AUTH_ENABLED === 'true'
}

/**
 * Telegram notification CHANNEL visibility (the row in the Уведомления tab).
 * Separate subsystem from [isTelegramAuthEnabled] (login/attach) — kept off until
 * the Telegram bot delivery is live. Default OFF → the Telegram channel row is hidden.
 * Build-time only (NEXT_PUBLIC_*).
 */
export function isTelegramNotificationsEnabled(): boolean {
  return process.env.NEXT_PUBLIC_TELEGRAM_NOTIFICATIONS_ENABLED === 'true'
}

/**
 * Browser/web-push notification channel visibility. Hidden temporarily until the
 * mobile app ships (push is only meaningful with the installed app). Default OFF →
 * the Push channel row is hidden. Build-time only (NEXT_PUBLIC_*).
 */
export function isPushEnabled(): boolean {
  return process.env.NEXT_PUBLIC_PUSH_ENABLED === 'true'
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

/**
 * Pair-chat: a master messaging an EXISTING client directly (bookingless) from the
 * CRM client card — the «Написать» button + bookingless inbox rows. Default OFF.
 *
 * Build-time only (NEXT_PUBLIC_*) → flipping this needs a FE rebuild; it is NOT the
 * kill-switch. The server-side kill-switch is the backend `app.chat.pair-chat.enabled`
 * (env `APP_CHAT_PAIR_CHAT_ENABLED`), which hard-blocks every relationship send/open
 * path regardless of a stale frontend. The two MUST be turned on together, and only
 * after the 152-ФЗ messaging-consent + retention guard-rails are met.
 */
export function isPairChatEnabled(): boolean {
  return process.env.NEXT_PUBLIC_PAIR_CHAT_ENABLED === 'true'
}

/**
 * Off-platform client capture (T1.1): the master can log a client by NAME ONLY (no phone) from the
 * walk-in / quick-add sheets → a backend STUB (no auth identity). Surfaces the «без телефона» option
 * in <ClientPicker>'s new-client mode. Default OFF.
 *
 * Build-time only (NEXT_PUBLIC_*) → flipping needs a FE rebuild; it is NOT the kill-switch. The
 * server-side gate is the backend `app.clients.stub-contacts.enabled`
 * (env `APP_CLIENTS_STUB_CONTACTS_ENABLED`). The two MUST be turned on together.
 */
export function isOffPlatformBookEnabled(): boolean {
  return process.env.NEXT_PUBLIC_OFF_PLATFORM_BOOK_ENABLED === 'true'
}

/**
 * Registration-time stub claim (T2.4): the «Вы [имя]?» plate shown during phone-OTP signup when the
 * number matches an off-platform record a master logged. On «Да» the person's existing bookings merge
 * into their fresh account. Default OFF.
 *
 * Build-time only (NEXT_PUBLIC_*) → flipping needs a FE rebuild; it is NOT the kill-switch. The
 * server-side gate is the backend `app.clients.stub-claim.enabled` (env `STUB_CLAIM_ENABLED`), which
 * also flips the walk-in path to create phone-stubs. The two MUST be turned on together — a phone-stub
 * whose owner's UI can't claim it would never surface to that user. Verify via `GET /api/runtime-config`.
 */
export function isStubClaimEnabled(): boolean {
  return process.env.NEXT_PUBLIC_STUB_CLAIM_ENABLED === 'true'
}

/**
 * Master inventory / materials surface (feature #11 Инкр.4): the /master/inventory
 * page (materials CRUD + per-service BOM editor) + the Себестоимость/Маржа columns
 * in master analytics. Default OFF.
 *
 * Build-time only (NEXT_PUBLIC_*) → flipping needs a FE rebuild; it is NOT a runtime
 * kill-switch. The server-side gate is the backend `app.inventory.enabled`
 * (env `APP_INVENTORY_ENABLED`), which 404s every inventory endpoint regardless of a
 * stale frontend. The two MUST be turned on together. Verify deployed value via
 * `GET /api/runtime-config`.
 */
export function isInventoryEnabled(): boolean {
  return process.env.NEXT_PUBLIC_INVENTORY_ENABLED === 'true'
}

/**
 * Финмодуль (Фазы 3/6/7) — расходы / P&L / касса-журнал (/master/finance).
 * Build-time only (NEXT_PUBLIC_*); the runtime kill-switch is the backend
 * `app.finance.expenses.enabled` (env `APP_FINANCE_EXPENSES_ENABLED`), which 404s
 * every finance endpoint. Turn both on together. Verify via `GET /api/runtime-config`.
 */
export function isFinanceEnabled(): boolean {
  return process.env.NEXT_PUBLIC_FINANCE_ENABLED === 'true'
}

/**
 * Salon payroll (Фаза 4) — staff earnings schemes + расчётные ведомости (/master/payroll).
 * Salon-owner only (the backend is owner-scoped + 404s non-owners). Build-time only (NEXT_PUBLIC_*);
 * the runtime kill-switch is the backend `app.finance.payroll.enabled` (env `APP_FINANCE_PAYROLL_ENABLED`).
 * Turn both on together. The actual payout stays gated by app.payments.enabled — this is management accounting.
 */
export function isPayrollEnabled(): boolean {
  return process.env.NEXT_PUBLIC_PAYROLL_ENABLED === 'true'
}

/**
 * Tier 2 #6 «Налоговая копилка» — the master's НПД reserve estimate (/master/tax).
 * Build-time only (NEXT_PUBLIC_*); the runtime kill-switch is the backend `app.tax.enabled`
 * (env `APP_TAX_ENABLED`), which 404s every tax endpoint. Turn both on together.
 */
export function isTaxEnabled(): boolean {
  return process.env.NEXT_PUBLIC_TAX_ENABLED === 'true'
}

/**
 * Tier 2 #2 «AI-контент-студия» — the caption generator (/master/content).
 * Build-time only (NEXT_PUBLIC_*); the runtime kill-switch is the backend `app.content.enabled`
 * (env `APP_CONTENT_ENABLED`), which 404s the generate endpoint. Turn both on together.
 */
export function isContentEnabled(): boolean {
  return process.env.NEXT_PUBLIC_CONTENT_ENABLED === 'true'
}

/**
 * Tier 2 #10 «Demand heatmap» — the booking-density view (/master/demand).
 * Build-time only; the runtime kill-switch is the backend `app.demand.enabled`
 * (env `APP_DEMAND_ENABLED`), which 404s the endpoint. Turn both on together.
 */
export function isDemandEnabled(): boolean {
  return process.env.NEXT_PUBLIC_DEMAND_ENABLED === 'true'
}

/**
 * Public marketing /reviews testimonial showcase. Default OFF → the page hides the showcase entirely
 * (no fabricated reviews) and shows just hero + CTA. Flip ON once there's enough real APPROVED review
 * volume to look credible; the showcase then pulls real, moderated, name-masked reviews from the BE.
 * Build-time only (NEXT_PUBLIC_*). The endpoint `/public/reviews/showcase` is always live + honest.
 */
export function isPublicReviewsEnabled(): boolean {
  return process.env.NEXT_PUBLIC_PUBLIC_REVIEWS_ENABLED === 'true'
}

/**
 * Tier 2 #8 «Абонементы» — the master «Выдать абонемент» (issue a cash/off-platform package to a
 * client) action on the CRM client card. Independent of the payments-gated packages page so it works
 * before the payments rail. Build-time only; the runtime kill-switch is the backend
 * `app.packages.manual-issue.enabled` (env `APP_PACKAGES_MANUAL_ISSUE_ENABLED`), which 404s the issue
 * endpoint. Turn both on together.
 */
export function isPackageIssueEnabled(): boolean {
  return process.env.NEXT_PUBLIC_PACKAGE_ISSUE_ENABLED === 'true'
}

/**
 * Master client-base import (T1.2): the /master/clients/import wizard — upload a CSV → dry-run
 * preview → commit (create clients) → revert. Default OFF.
 *
 * Build-time only (NEXT_PUBLIC_*) → flipping needs a FE rebuild; it is NOT a runtime kill-switch.
 * The server-side gate is the backend `app.clients.import.enabled`, which blocks every import
 * endpoint regardless of a stale frontend. The two MUST be turned on together. Verify the deployed
 * value via `GET /api/runtime-config`.
 */
export function isClientImportEnabled(): boolean {
  return process.env.NEXT_PUBLIC_CLIENT_IMPORT_ENABLED === 'true'
}

/**
 * CalDAV calendar sync (T2.2): the /master/calendar-sync page (connect Yandex 360 / Apple / generic
 * CalDAV → external busy blocks your Qleex availability + bookings publish there). Default OFF. The
 * server gate is `app.calendarsync.enabled` (the controller 404s when off); the two MUST move together.
 * Build-time only (NEXT_PUBLIC_*).
 */
export function isCalendarSyncEnabled(): boolean {
  return process.env.NEXT_PUBLIC_CALENDAR_SYNC_ENABLED === 'true'
}

/**
 * Waitlist surfaces (T2.1): the master calendar «Очередь» queue panel + the client «встать в
 * очередь» sheet on a full day. Default OFF. The waitlist BACKEND is enabled by default
 * (app.waitlist.enabled) and the auto-offer engine already runs; this flag only gates the NEW UI so
 * we can dark-launch the surfaces. Build-time only (NEXT_PUBLIC_*) → flipping needs a FE rebuild.
 */
export function isWaitlistEnabled(): boolean {
  return process.env.NEXT_PUBLIC_WAITLIST_ENABLED === 'true'
}

/**
 * Recurring breaks (T1.5): the master schedule «Повторяющиеся перерывы» section (e.g. lunch every
 * weekday).
 *
 * **Default ON since the Фаза-4 schedule pass** — the dark-launch is over: the backend gate
 * `app.scheduling.recurring-breaks.enabled` is already `true` on prod (`application-prod.yml`), the
 * endpoints, the slice expander and the slot-engine subtraction all ship, and the UI section is
 * complete. Only an emergency kill-switch remains (`NEXT_PUBLIC_RECURRING_BREAKS_ENABLED=false`).
 *
 * Build-time only (NEXT_PUBLIC_*) → flipping needs a FE rebuild; it is NOT the real kill-switch. The
 * authoritative gate stays server-side: with the backend property off the controller 404s AND the
 * expansion stays inert regardless of what the frontend renders. If the backend is ever turned off,
 * turn this off in the same deploy. Verify the deployed value via `/api/runtime-config`.
 */
export function isRecurringBreaksEnabled(): boolean {
  return process.env.NEXT_PUBLIC_RECURRING_BREAKS_ENABLED !== 'false'
}

/**
 * Enables the «Маршрут» (directions) button for masters that have a typed
 * address but were never geocoded (no lat/lng). When on, the button routes via
 * the provider's free-text address search (Яндекс Карты / Google / Apple /
 * 2ГИС) instead of staying disabled. When off, behaviour is unchanged —
 * directions require coordinates.
 *
 * **Default ON** — this is the fix for the dead «Маршрут» button: it's a pure
 * UX/URL change with no backend dependency and no cost, so it ships live and
 * keeps only an emergency kill-switch (`NEXT_PUBLIC_ROUTE_ADDRESS_FALLBACK=false`).
 * Verify deployed value via `GET /api/runtime-config`. Build-time only.
 */
export function isRouteAddressFallbackEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ROUTE_ADDRESS_FALLBACK !== 'false'
}

/**
 * Enables the active "Определить автоматически" GPS city-detection flow
 * (Yandex-Eda-style: permission priming → browser geolocation →
 * reverse-geocode → set city). Passive IP-based detection
 * (`NEXT_PUBLIC_GEO_AUTO_DETECT_ENABLED`) is independent and stays the baseline.
 *
 * Default OFF (dark-launch). Build-time only (NEXT_PUBLIC_*). Verify deployed
 * value via `GET /api/runtime-config`.
 */
export function isGpsCityDetectEnabled(): boolean {
  // Default ON: the prerequisites are live — anonymous reverse-geocode (so new
  // visitors work) and correct backend IP detection. The active "Определить
  // автоматически" button is opt-in and the silent refine only acts on an
  // already-granted permission (never prompts), so default-on is non-intrusive.
  // Emergency kill-switch: NEXT_PUBLIC_GPS_CITY_DETECT=false.
  return process.env.NEXT_PUBLIC_GPS_CITY_DETECT !== 'false'
}

/**
 * Passive IP-based city auto-detection (middleware → /cities/detect). Default
 * ON; opt out with `NEXT_PUBLIC_GEO_AUTO_DETECT_ENABLED=false`. Canonical source
 * for app code (e.g. /api/runtime-config). NOTE: `middleware.ts` keeps its own
 * identical local copy on purpose — it runs in the edge runtime and must not
 * import this module's (payments) dependency graph; keep the two in sync.
 */
export function isGeoAutoDetectEnabled(): boolean {
  return process.env.NEXT_PUBLIC_GEO_AUTO_DETECT_ENABLED !== 'false'
}

/**
 * Referral programme — `/profile/referrals`, the profile entry point, the booking-success
 * CTA and the `?ref=CODE` capture + post-login claim.
 *
 * **Default OFF, and deliberately so** — unlike the reviews/waitlist flags that were
 * flipped on 2026-07-21. The invite and reward promo codes are ordinary promo codes, and
 * `PromoCodeService` refuses to apply ANY promo code while `app.payments.enabled=false`
 * (`paymentMode != FULL_CARD`). The machinery is complete and the graph is built, but the
 * reward cannot be spent yet — shipping the surface lit would advertise a discount the
 * product cannot honour today. Flip it on together with the payments rail.
 *
 * Build-time only (NEXT_PUBLIC_*). The runtime kill-switch is the backend
 * `app.referral.enabled`, which 409s both endpoints regardless of a stale frontend, and is
 * mirrored to clients as `referralEnabled` on `GET /api/v1/public/config`.
 */
export function isReferralEnabled(): boolean {
  return process.env.NEXT_PUBLIC_REFERRAL_ENABLED === 'true'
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

