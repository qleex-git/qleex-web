import { api, getDeviceId, withRegContext, turnstileHeaders } from './helpers'
import type { AccountContext } from './helpers'
import type {
  ApiResponse,
  ClientSelfStats,
  TokenResponse,
  TelegramLoginIntentResponse,
  User,
} from '@/types/api'

/**
 * Registration-data payload required by every first-time-create code path on
 * the backend (V39 + Sprint 1B). Returning users (existing user_id matched in
 * `findOrCreateUser`) ignore this — the gate only fires on the creation
 * branch, so passing `undefined` from a returning-login flow is safe.
 *
 * Backend rejects new-user creation when:
 *   - any of the 4 mandatory document IDs (TERMS / PRIVACY / PD_CONSENT /
 *     AGE_DECLARATION) is missing from `acceptances`
 *   - `ageDeclared` is false
 *   - `birthDate` is set to a date < 18 years before today
 *
 * Documents are loaded via `legalApi.listCurrentDocuments()` and the IDs are
 * collected by `LegalAcceptanceCheckboxes` from the user's tick events.
 */
export interface RegistrationData {
  acceptances: string[]
  ageDeclared: boolean
  gender?: 'NOT_SPECIFIED' | 'MALE' | 'FEMALE'
  birthDate?: string | null
}

/** Staff login step-1 result: a pre-auth token (step 2 required) or tokens (break-glass). */
export interface StaffLoginStep1Response {
  otpRequired: boolean
  preAuthToken?: string
  accessToken?: string
  refreshToken?: string
  tokenType?: string
  mustChangePassword?: boolean
  /** Step-2 method the FE must run when otpRequired: 'WEBAUTHN' (passkey) or 'EMAIL_OTP'. */
  mfaMethod?: 'WEBAUTHN' | 'EMAIL_OTP'
}

/** Staff login step-2 result: issued tokens + forced-password-change flag. */
export interface StaffLoginVerifyResponse {
  accessToken: string
  refreshToken: string
  tokenType: string
  mustChangePassword: boolean
}

export const authApi = {
  requestPhoneOtp: (phone: string, turnstileToken?: string | null) =>
    api.post<ApiResponse<null>>('/auth/phone/request', { phone }, {
      headers: turnstileHeaders(turnstileToken),
    }),

  verifyPhoneOtp: (
    phone: string,
    code: string,
    context?: AccountContext,
    registrationData?: RegistrationData,
  ) =>
    api.post<ApiResponse<TokenResponse>>('/auth/phone/verify',
      { phone, code, deviceId: getDeviceId(), registrationData },
      withRegContext(context),
    ),

  requestEmailOtp: (email: string, turnstileToken?: string | null) =>
    api.post<ApiResponse<null>>('/auth/email/request', { email }, {
      headers: turnstileHeaders(turnstileToken),
    }),

  verifyEmailOtp: (
    email: string,
    code: string,
    context?: AccountContext,
    registrationData?: RegistrationData,
  ) =>
    api.post<ApiResponse<TokenResponse>>('/auth/email/verify',
      { email, code, deviceId: getDeviceId(), registrationData },
      withRegContext(context),
    ),

  // Staff (ADMIN/SUPPORT) 2-step login: email+password → email-OTP.
  staffLogin: (email: string, password: string, turnstileToken?: string | null) =>
    api.post<ApiResponse<StaffLoginStep1Response>>('/auth/staff/login',
      { email, password, deviceId: getDeviceId() },
      { headers: turnstileHeaders(turnstileToken) },
    ),

  staffLoginVerify: (preAuthToken: string, code: string, turnstileToken?: string | null) =>
    api.post<ApiResponse<StaffLoginVerifyResponse>>('/auth/staff/login/verify',
      { preAuthToken, code, deviceId: getDeviceId() },
      { headers: turnstileHeaders(turnstileToken) },
    ),

  // Staff login step-2 via WebAuthn passkey. Options returns the browser get-JSON string; verify
  // takes the assertion JSON (stringified) produced by @simplewebauthn startAuthentication().
  staffLoginWebauthnOptions: (preAuthToken: string) =>
    api.post<ApiResponse<string>>('/auth/staff/login/webauthn/options', { preAuthToken }),

  staffLoginWebauthnVerify: (preAuthToken: string, assertion: string) =>
    api.post<ApiResponse<StaffLoginVerifyResponse>>('/auth/staff/login/webauthn/verify',
      { preAuthToken, assertion, deviceId: getDeviceId() }),

  staffLoginRecovery: (preAuthToken: string, recoveryCode: string) =>
    api.post<ApiResponse<StaffLoginVerifyResponse>>('/auth/staff/login/recovery',
      { preAuthToken, recoveryCode, deviceId: getDeviceId() }),

  staffConfirmEmail: (token: string) =>
    api.post<ApiResponse<null>>('/auth/staff/confirm-email', { token }),

  staffChangePassword: (currentPassword: string, newPassword: string) =>
    api.post<ApiResponse<null>>('/auth/staff/password/change', { currentPassword, newPassword }),

  /**
   * Passwordless magic-link: request a sign-in link to [email]. Always succeeds
   * (200) for any valid email — unified sign-in/sign-up, no account-existence
   * enumeration. CLIENT/MASTER only (backend 404s on admin/support sub-sites).
   */
  requestMagicLink: (email: string, turnstileToken?: string | null) =>
    api.post<ApiResponse<null>>('/auth/email/magic-link/request', { email }, {
      headers: turnstileHeaders(turnstileToken),
    }),

  /**
   * Consume the single-use [token] read from the magic-link URL fragment. The
   * account context is bound server-side to the token (not the client), so no
   * X-Registration-Context here. Returns the same AuthVerifyResponse shape as
   * email-OTP verify (authenticated | registration_pending). [registrationData]
   * carries the consent bundle for a first-time sign-up.
   */
  verifyMagicLink: (token: string, registrationData?: RegistrationData) =>
    api.post<ApiResponse<TokenResponse>>('/auth/email/magic-link/verify', {
      token,
      deviceId: getDeviceId(),
      registrationData,
    }),

  telegramIntent: (context?: AccountContext) =>
    api.post<ApiResponse<TelegramLoginIntentResponse>>('/auth/telegram/intent', null,
      withRegContext(context),
    ),

  telegramVerify: (
    sessionToken: string,
    code: string,
    registrationData?: RegistrationData,
  ) =>
    api.post<ApiResponse<TokenResponse>>('/auth/telegram/verify', {
      sessionToken,
      code,
      deviceId: getDeviceId(),
      registrationData,
    }),

  loginTelegram: (
    initData: string,
    context?: AccountContext,
    registrationData?: RegistrationData,
  ) =>
    api.post<ApiResponse<TokenResponse>>('/auth/telegram',
      { initData, deviceId: getDeviceId(), registrationData },
      withRegContext(context),
    ),

  /**
   * Stage 2 of the two-stage registration flow — POSTs the legal acceptance
   * bundle + optional marketing opt-in to finalise a pending registration
   * issued by a prior verify call.
   *
   * Backend gated by `app.auth.split-consent.enabled`. Frontend should only
   * call this when a prior verify response carried `result: "registration_pending"`.
   *
   * `marketingOptIn` rides in the body (NOT a separate fire-and-forget POST):
   * the marketing consent decision is written in the same database transaction
   * as user creation, so no drift between auth state and consent state.
   */
  completeRegistration: (
    pendingToken: string,
    registrationData: RegistrationData,
    marketingOptIn: boolean,
    /** T2.4 — the user's answer to «Вы [имя]?». true → claim the off-platform bookings on this number. */
    claimStub = false,
  ) =>
    api.post<ApiResponse<TokenResponse>>('/auth/registration/complete', {
      pendingToken,
      deviceId: getDeviceId(),
      registrationData,
      marketingOptIn,
      claimStub,
    }),

  /**
   * F128 — DEPRECATED. Production callers must use `refreshSession()` from
   * `@/lib/auth-session` (which proxies through the BFF route at
   * `/api/auth/refresh`, where the RT lives in an HttpOnly cookie). This
   * method exists only for tests that exercise the legacy direct-axios path
   * and bypasses the BFF — never call from product code.
   * @deprecated Use refreshSession() from @/lib/auth-session
   */
  refresh: (refreshToken: string) =>
    api.post<ApiResponse<TokenResponse>>('/auth/refresh', { refreshToken, deviceId: getDeviceId() }),

  // 15s per-request timeout: the on-load bootstrap awaits whoami before clearing
  // `refreshing`; a stalled connection (no axios global timeout) would otherwise
  // pin the spinner / blank the staff layouts until the OS/nginx timeout (~60s+).
  whoami: () => api.get<ApiResponse<User>>('/app/me', { timeout: 15_000 }),

  updateMe: (data: {
    name: string
    avatarUrl?: string | null
    gender?: 'NOT_SPECIFIED' | 'MALE' | 'FEMALE'
    birthDate?: string | null
  }) =>
    api.put<ApiResponse<User>>('/app/me', data),

  deleteAccount: () => api.delete<ApiResponse<User>>('/app/me'),

  restoreAccount: () => api.post<ApiResponse<User>>('/app/me/restore'),

  exportMyData: () => api.post('/app/me/data-export', null, { responseType: 'blob' }),

  getMyStats: () => api.get<ApiResponse<ClientSelfStats>>('/app/me/stats').then(r => r.data.data),

  /**
   * Stage-4 step-up re-authentication. Validates a fresh OTP from the user's
   * verified phone OR email (channel must be specified — backend doesn't
   * guess to avoid incrementing attempts on the wrong OTP row). On success
   * the backend plants a single-use Redis marker that subsequent sensitive
   * mutations (phone change-*, email change-*, identity connect/disconnect)
   * consume via [ReAuthService.requireStepUp]. Marker TTL is 5 min.
   */
  reauth: (otp: string, channel: 'PHONE' | 'EMAIL') =>
    api.post<ApiResponse<{ stepUpExpiresAt: string }>>('/app/me/auth/reauth', { otp, channel }),

  /**
   * WebAuthn step-up (enrolled staff). `options` returns the assertion challenge JSON; the FE feeds
   * its `.publicKey` to @simplewebauthn startAuthentication, then posts the response back to `verify`,
   * which plants the same single-use step-up marker as the OTP path.
   */
  reauthWebauthnOptions: () =>
    api.post<ApiResponse<string>>('/app/me/auth/reauth/webauthn/options'),
  reauthWebauthnVerify: (assertion: string) =>
    api.post<ApiResponse<{ stepUpExpiresAt: string }>>('/app/me/auth/reauth/webauthn/verify', { assertion }),
}
