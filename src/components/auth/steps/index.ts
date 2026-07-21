export { AuthIdentifierStep } from './AuthIdentifierStep'
// ONE OTP step for every channel (email / phone / telegram) — the former
// AuthTelegramOtpStep was a near-duplicate and was folded in 2026-07-21.
export { AuthOtpStep, type OtpChannel } from './AuthOtpStep'
export { AuthConsentStep } from './AuthConsentStep'
export { AuthClaimStubStep } from './AuthClaimStubStep'
export { AuthNameStep } from './AuthNameStep'
export { AuthMagicLinkStep } from './AuthMagicLinkStep'
export { AuthMagicLinkSentStep } from './AuthMagicLinkSentStep'
