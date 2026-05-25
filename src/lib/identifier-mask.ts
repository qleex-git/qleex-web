/**
 * Display-side masking for user identifiers (email, phone). Used on Security
 * pages and any UI surface where the full identifier is sensitive over-the-
 * shoulder but the user still needs to recognize "yes this is my account".
 *
 * Backend has its own `IdentifierMasker.kt` for audit-log writes — these are
 * UI-facing and aim for legibility, not log-hash uniqueness, so the rules
 * differ slightly (we keep more context characters since the audience is the
 * account owner themselves).
 *
 * Pure functions, no React deps — testable in isolation.
 */

const BULLET = '•' // •

/**
 * `alice@example.com` → `a••••@example.com`
 *
 * Rules:
 * - Local part: first char + (length−1) bullets, but cap bullet run at 6 so a
 *   long address doesn't blow up the UI line. Empty local part → all bullets.
 * - Domain shown in full — domain alone isn't usable for account takeover and
 *   the user needs it to recognize their inbox.
 * - Malformed input (no `@`, empty) → returns the original string so the
 *   caller renders something rather than a crash dash.
 */
export function maskEmail(email: string | null | undefined): string {
  if (!email) return ''
  const at = email.lastIndexOf('@')
  if (at <= 0) return email
  const local = email.slice(0, at)
  const domain = email.slice(at) // includes '@'
  const head = local.charAt(0)
  const bulletCount = Math.min(Math.max(local.length - 1, 1), 6)
  return `${head}${BULLET.repeat(bulletCount)}${domain}`
}

/**
 * `+79991234567` → `+7 ••• ••• •• 67`
 *
 * Rules (per security review — reveal-last-2 strategy, format-agnostic):
 * - Always reveal the country prefix (first digit after `+`) and the LAST
 *   TWO digits — enough for the user to recognize their own number, not
 *   enough for an observer to dial it.
 * - Everything in between is bullets. The first-digit-of-operator-block is
 *   NOT revealed (it would leak whether the number is mobile vs landline).
 * - For RU canonical 11-digit numbers we apply the conventional spacing
 *   `+X NNN NNN NN NN` for legibility; other lengths get a compact mask.
 * - Empty / malformed (< 4 digits) → returns the original string so the
 *   caller renders something rather than a crash dash.
 */
export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return ''
  let digits = phone.replace(/\D/g, '')
  if (digits.length < 4) return phone
  // RU vernacular: users often store `89991234567` (leading 8) instead of
  // `+79991234567`. Without normalisation the country digit reads as "8"
  // and the output `+8 ••• ••• •• 67` looks like a fabricated international
  // number. Map RU 11-digit `8XXX…` to `+7XXX…` before masking.
  if (digits.length === 11 && digits.startsWith('8')) {
    digits = '7' + digits.slice(1)
  }
  const country = digits.charAt(0)
  const last2 = digits.slice(-2)
  // RU canonical 11-digit (+7 NNN NNN NN NN) — apply visual spacing.
  if (digits.length === 11) {
    return `+${country} ${BULLET.repeat(3)} ${BULLET.repeat(3)} ${BULLET.repeat(2)} ${last2}`
  }
  // E.164 / short / non-RU — compact mask without spacing assumptions.
  const middle = BULLET.repeat(Math.max(digits.length - 3, 1))
  return `+${country}${middle}${last2}`
}
