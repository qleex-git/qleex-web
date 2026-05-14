// Stable per-form Turnstile `action` strings — must match backend
// `com.qleex.security.TurnstileActions` exactly. The backend rejects any
// token whose action does not match the endpoint that consumed it (see
// audit-2026-05-09 finding VB4); a frontend / backend mismatch on these
// strings causes 100% rejection at the offending endpoint.
//
// Last sync verified: 2026-05-14 against Qleex backend commit on mac-dev (PR-8).
// When changing any of these, also update the backend constants file:
//   `src/main/kotlin/com/qleex/security/TurnstileActions.kt`
// — there is no codegen pipeline tying the two; the sync is by-convention.
//
// Caller map:
//   PHONE_OTP_REQUEST       — auth/steps/AuthIdentifierStep + components/auth/steps/AuthIdentifierStep
//   EMAIL_OTP_REQUEST       — same pair (mode toggle)
//   STAFF_LOGIN             — Used by the admin / support staff portals
//   STAFF_EMAIL_OTP_REQUEST — (separate frontend repos / future modules);
//   STAFF_EMAIL_OTP_VERIFY  — kept here so a copy of this constants module
//                             can be lifted wholesale into the staff repo
//                             without partial drift across products.
//   EMAIL_ADD_REQUEST       — components/email/EmailAddDialog (PR-8 §9.6)
//   EMAIL_CHANGE_REQUEST    — app/profile/security/page (PR-8 §9.6)
export const TurnstileActions = {
  PHONE_OTP_REQUEST: 'phone_otp_request',
  EMAIL_OTP_REQUEST: 'email_otp_request',
  STAFF_LOGIN: 'staff_login',
  STAFF_EMAIL_OTP_REQUEST: 'staff_email_otp_request',
  STAFF_EMAIL_OTP_VERIFY: 'staff_email_otp_verify',
  EMAIL_ADD_REQUEST: 'email_add_request',
  EMAIL_CHANGE_REQUEST: 'email_change_request',
} as const

export type TurnstileAction = (typeof TurnstileActions)[keyof typeof TurnstileActions]
