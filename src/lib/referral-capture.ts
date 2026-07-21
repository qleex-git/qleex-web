import { extractErrorCode } from './api-error'

/**
 * `?ref=CODE` capture → post-login claim.
 *
 * Registration happens through at least five auth flows (phone / email /
 * telegram-deeplink / TMA / OAuth). Threading a `referralCode` field through
 * every one of those DTOs would be a wide, fragile edit, so the backend exposes
 * a single `POST /api/v1/app/referrals/claim` instead and the frontend owns the
 * memory: capture the code from the landing URL, keep it across the signup,
 * replay it once the visitor is authenticated.
 *
 * The store is deliberately `localStorage`, not `sessionStorage`: a signup can
 * bounce through a Telegram bot chat or an email link in another tab, which
 * ends the session storage of the original tab.
 */

export const PENDING_REFERRAL_STORAGE_KEY = 'qleex-pending-ref'

/**
 * Mirrors the backend DB CHECK on `promo_codes.code` (`^[A-Z0-9_-]{3,32}$`).
 * Anything else is somebody probing the query string — never stored, never sent.
 */
export const REFERRAL_CODE_PATTERN = /^[A-Z0-9_-]{3,32}$/

/**
 * How long a capture survives. The backend is the real authority (the claim
 * window is measured from `user.createdAt`, default 72h); this only stops a
 * forgotten code from following a device around forever.
 */
const CAPTURE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000

interface StoredCapture {
  code: string
  at: number
}

/**
 * One specific Russian message per backend `ErrorCode.REFERRAL_*`. No generic
 * fallback on purpose — a vague "что-то пошло не так" on a referral rejection
 * is exactly the moment a person needs to be told which rule they hit.
 */
export const REFERRAL_ERROR_MESSAGES: Record<string, string> = {
  REFERRAL_DISABLED: 'Реферальная программа сейчас недоступна',
  REFERRAL_CODE_INVALID: 'Такого реферального кода не существует',
  REFERRAL_ALREADY_CLAIMED: 'К этому аккаунту уже применён реферальный код',
  REFERRAL_WINDOW_EXPIRED: 'Код принимается только сразу после регистрации — срок истёк',
  REFERRAL_NOT_ELIGIBLE: 'Код доступен только новым клиентам — у вас уже есть завершённая запись',
  REFERRAL_SELF_CLAIM: 'Нельзя пригласить самого себя',
}

/** The specific message for a referral-domain error, or `undefined` if it isn't one. */
export function referralErrorMessage(err: unknown): string | undefined {
  const code = extractErrorCode(err)
  return code ? REFERRAL_ERROR_MESSAGES[code] : undefined
}

/**
 * `true` when the backend has DECIDED this claim is not allowed (any REFERRAL_*
 * code). Those are terminal — drop the capture. Everything else (network blip,
 * 5xx, rate limit) leaves the capture in place so the next session retries.
 */
export function isReferralDomainRejection(err: unknown): boolean {
  const code = extractErrorCode(err)
  return code !== undefined && code in REFERRAL_ERROR_MESSAGES
}

/**
 * Read `?ref=` out of a query string and persist it. Returns the normalised code
 * or `null` when the param is absent or malformed.
 *
 * Last click wins: a visitor who follows a second invite link before signing up
 * is attributed to the person whose link they actually arrived on. An absent
 * `ref` never clears an earlier capture — the signup itself navigates away from
 * the landing URL.
 */
export function captureReferralCode(search: string): string | null {
  const raw = new URLSearchParams(search).get('ref')
  if (!raw) return null
  const code = raw.trim().toUpperCase()
  if (!REFERRAL_CODE_PATTERN.test(code)) return null
  try {
    const payload: StoredCapture = { code, at: Date.now() }
    localStorage.setItem(PENDING_REFERRAL_STORAGE_KEY, JSON.stringify(payload))
  } catch {
    // private mode / storage disabled — attribution is best-effort, never a blocker
    return code
  }
  return code
}

/** The pending code, or `null` when there is none / it aged out / storage is unreadable. */
export function readPendingReferralCode(): string | null {
  let stored: string | null = null
  try {
    stored = localStorage.getItem(PENDING_REFERRAL_STORAGE_KEY)
  } catch {
    return null
  }
  if (!stored) return null

  let parsed: StoredCapture
  try {
    parsed = JSON.parse(stored) as StoredCapture
  } catch {
    clearPendingReferralCode()
    return null
  }

  if (typeof parsed?.code !== 'string' || !REFERRAL_CODE_PATTERN.test(parsed.code)) {
    clearPendingReferralCode()
    return null
  }
  if (typeof parsed.at !== 'number' || Date.now() - parsed.at > CAPTURE_MAX_AGE_MS) {
    clearPendingReferralCode()
    return null
  }
  return parsed.code
}

export function clearPendingReferralCode(): void {
  try {
    localStorage.removeItem(PENDING_REFERRAL_STORAGE_KEY)
  } catch {
    // nothing to do — the capture was never persisted
  }
}
