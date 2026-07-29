// ─── Email normalisation + validation (shared by every auth surface) ─────────
//
// Why this file exists (bug, 2026-07-27): a master reported «после ввода почты
// не загорается кнопка "Получить код"» on master.qleex.com opened inside the
// Telegram in-app browser. The CTA is gated on `isValidEmail(email)` and the
// regex rejects ANY whitespace (`[^\s@]+@[^\s@]+\.[^\s@]+`). Mobile keyboards
// (Gboard/Samsung/iOS) append a trailing space when you tap an address from the
// suggestion strip, and an in-app-browser paste can carry a leading space, a
// NBSP or a zero-width char. The address LOOKS perfect, the button stays dim,
// and MasterAuthPage rendered no error at all — a dead end with no feedback.
//
// So: never validate the raw field value. Normalise first, everywhere — and
// normalise ON INPUT so the user sees the address that will actually be sent.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Every character that can silently ride along with a pasted / autofilled
 * address and break the validation regex: ASCII whitespace, NBSP, Mongolian
 * vowel separator, the zero-width family, word-joiner and BOM.
 */
const INVISIBLE_RE = new RegExp('[\\s\\u00A0\\u180E\\u200B-\\u200D\\u2060\\uFEFF]', 'g')

/**
 * Strip invisible characters and a `mailto:` prefix (some in-app browsers hand
 * one over on paste). Case is deliberately preserved — the local part is
 * case-sensitive per RFC 5321 and the backend owns any case folding.
 */
export function normalizeEmail(raw: string): string {
  return raw.replace(INVISIBLE_RE, '').replace(/^mailto:/i, '')
}

/** Validate an address, normalising first — never gate a CTA on the raw value. */
export function isValidEmail(e: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(e))
}
