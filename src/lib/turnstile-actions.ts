// Stable per-form Turnstile `action` strings — must match backend
// `com.qleex.security.TurnstileActions` exactly. The backend rejects any
// token whose action does not match the endpoint that consumed it (see
// audit-2026-05-09 finding VB4); a frontend / backend mismatch on these
// strings causes 100% rejection at the offending endpoint.
export const TurnstileActions = {
  PHONE_OTP_REQUEST: 'phone_otp_request',
  EMAIL_OTP_REQUEST: 'email_otp_request',
  STAFF_LOGIN: 'staff_login',
  STAFF_EMAIL_OTP_REQUEST: 'staff_email_otp_request',
  STAFF_EMAIL_OTP_VERIFY: 'staff_email_otp_verify',
} as const

export type TurnstileAction = (typeof TurnstileActions)[keyof typeof TurnstileActions]
