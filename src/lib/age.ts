/**
 * Age helpers used by the consent-step birth-date input + profile-edit
 * birthDate field. Extracted to a single utility so the leap-year +
 * timezone-edge logic lives in one place.
 *
 * Server is authoritative — the backend re-computes age in
 * `AuthService.completePendingRegistration` and rejects mismatch with
 * AGE_DECLARATION_MISMATCH. These helpers exist for UX-level gating
 * (disable submit, show inline error) — never as the security boundary.
 *
 * `today` is injected so tests can pin a fixed date and so SSR-rendered
 * pages can pass a server-provided clock via `useToday()` to avoid
 * hydration mismatches.
 */
import { differenceInYears, parseISO } from 'date-fns'

const MIN_AGE_YEARS = 18

/**
 * Parse an ISO date string (yyyy-MM-dd) into a Date. Returns `null` for
 * invalid input — caller treats null as "no valid birth date".
 */
function safeParseIso(birthDate: string | null | undefined): Date | null {
  if (!birthDate) return null
  const trimmed = birthDate.trim()
  if (!trimmed) return null
  const parsed = parseISO(trimmed)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed
}

/**
 * Compute the user's completed age in years on [today]. Returns `null` if
 * [birthDate] is missing/invalid or is in the future.
 *
 * Uses `date-fns/differenceInYears` which correctly handles leap years
 * (e.g. born 2008-02-29, today 2026-02-28 → 17; today 2026-03-01 → 18).
 */
export function computeAge(
  birthDate: string | null | undefined,
  today: Date,
): number | null {
  const dob = safeParseIso(birthDate)
  if (dob === null) return null
  if (dob.getTime() > today.getTime()) return null
  return differenceInYears(today, dob)
}

/**
 * Returns true iff the user is at least 18 years old on [today]. False for
 * any invalid / missing / future birth date — caller must treat false as
 * "submit blocked".
 */
export function isAdult(
  birthDate: string | null | undefined,
  today: Date,
): boolean {
  const age = computeAge(birthDate, today)
  return age !== null && age >= MIN_AGE_YEARS
}

/**
 * Russian plural form for whole-year counts: "1 год", "2 года", "5 лет".
 * Quick-and-dirty rule (mod 10 + mod 100) — full Slavic pluralization
 * library is overkill for 0-150 years.
 */
export function formatRussianYears(years: number): string {
  const mod10 = years % 10
  const mod100 = years % 100
  if (mod10 === 1 && mod100 !== 11) return `${years} год`
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return `${years} года`
  return `${years} лет`
}
