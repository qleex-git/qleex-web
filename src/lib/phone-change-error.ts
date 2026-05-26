import { extractErrorCode, extractErrorDetails } from './api-error'

/**
 * Stage-3-tail helper — maps phone change-request error codes to
 * user-friendly inline messages. Two codes get special handling:
 *
 * - `PHONE_CHANGE_PENDING` (details.hasActive=true): there's already an
 *   active 24h-window change. The banner above the phone section shows
 *   it; the inline error just nudges the user there.
 * - `PHONE_CHANGE_COOLDOWN` (details.unlockAt=ISO instant): 48h cooldown
 *   since last change attempt. Format as a relative-time copy
 *   ("повторите через 2 дня") so the user doesn't have to parse the raw
 *   ISO instant.
 *
 * Returns null for everything else (caller falls back to
 * `inlineErrorMessage`).
 */
export function phoneChangeInlineHint(err: unknown): string | null {
  const code = extractErrorCode(err)
  if (code === 'PHONE_CHANGE_PENDING') {
    return 'У вас уже идёт смена номера — см. баннер выше'
  }
  if (code === 'PHONE_CHANGE_COOLDOWN') {
    const details = extractErrorDetails(err)
    const unlockAtRaw = details?.unlockAt
    if (typeof unlockAtRaw === 'string') {
      const formatted = formatRelativeFuture(unlockAtRaw)
      if (formatted) return `Можно повторить ${formatted}`
    }
    return 'Слишком частая смена — попробуйте позже'
  }
  return null
}

/**
 * Format an ISO-8601 instant in the future as a Russian relative-time
 * phrase ("через 2 дня", "через 3 часа", "через 12 минут").
 *
 * Returns null if the parse fails or the instant is in the past
 * (caller falls back to a generic message).
 *
 * Kept locale-fixed to ru-RU because the wording is fed into a
 * pre-translated copy template; switching it via Intl would change the
 * surrounding sentence agreement and is not worth the polish today.
 */
export function formatRelativeFuture(isoInstant: string): string | null {
  const target = new Date(isoInstant)
  if (Number.isNaN(target.getTime())) return null
  const diffMs = target.getTime() - Date.now()
  if (diffMs <= 0) return null

  const minutes = Math.floor(diffMs / 60_000)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)

  if (days >= 1) return `через ${days} ${pluralizeRu(days, 'день', 'дня', 'дней')}`
  if (hours >= 1) return `через ${hours} ${pluralizeRu(hours, 'час', 'часа', 'часов')}`
  if (minutes >= 1) return `через ${minutes} ${pluralizeRu(minutes, 'минуту', 'минуты', 'минут')}`
  return 'через несколько секунд'
}

function pluralizeRu(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod100 >= 11 && mod100 <= 14) return many
  if (mod10 === 1) return one
  if (mod10 >= 2 && mod10 <= 4) return few
  return many
}
