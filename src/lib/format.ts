/**
 * Replace literal `&nbsp;` markers in plain text with the U+00A0 NO-BREAK SPACE
 * character so the visual non-breaking space renders through a normal `{text}`
 * binding — no `dangerouslySetInnerHTML` required.
 *
 * Why: writing `&nbsp;` in JSX and then injecting via `dangerouslySetInnerHTML`
 * leaves an always-on XSS surface in the file (false positives in SAST and a
 * paste-trap for future contributors who copy the pattern with API data).
 */
export function nbsp(text: string): string {
  return text.replace(/&nbsp;/g, ' ')
}

/** 12345 → "123,45 ₽", 10000 → "100 ₽" (RU locale, comma separator) */
export function formatKopecks(kopecks: number): string {
  const rub = kopecks / 100
  return (
    rub.toLocaleString('ru-RU', {
      minimumFractionDigits: kopecks % 100 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }) + ' ₽'
  )
}

/** "abc12345-6789-..." → "abc12345…", safe for short/empty strings */
export function shortId(id: string, len = 8): string {
  if (!id || id.length <= len) return id ?? ''
  return id.slice(0, len) + '…'
}

/** ISO → "12 мар, 14:30" (short) or "12 мар 2025, 14:30:15" (full), ru-RU locale */
export function formatDateTime(iso: string, full = false): string {
  const d = new Date(iso)
  if (full) {
    return d.toLocaleString('ru-RU', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  }
  return d.toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * Render a booking's startsAt in the master's timezone, not the viewer's. Admin/support
 * staff operate from different regions than the master they are investigating — without
 * forcing the zone, a Moscow operator reading a Novosibirsk booking (UTC+7) sees the
 * wall-clock time shifted by 4 hours, which breaks no-show and dispute workflows.
 */
const TIMEZONE_FALLBACK = 'Europe/Moscow'

export function formatDateTimeInTz(
  iso: string,
  timezone: string | null | undefined,
  variant: 'short' | 'long' = 'short',
): string {
  const tz = timezone || TIMEZONE_FALLBACK
  const d = new Date(iso)
  const opts: Intl.DateTimeFormatOptions = variant === 'long'
    ? { weekday: 'short', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: tz }
    : { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: tz }
  return d.toLocaleString('ru-RU', opts)
}

/** 3.5 → "3 ч 30 мин", 0.5 → "30 мин", 48 → "2 д", 0 → "<1 ч" */
export function formatAgeHours(hours: number): string {
  if (hours <= 0) return '<1 ч'
  if (hours >= 24) {
    const days = Math.floor(hours / 24)
    return `${days} д`
  }
  const h = Math.floor(hours)
  const m = Math.round((hours - h) * 60)
  if (h === 0) return `${m} мин`
  if (m === 0) return `${h} ч`
  return `${h} ч ${m} мин`
}

/** Format next available slot in master-local timezone.
 * Same day: "Сегодня в 14:00" / Next day: "Завтра в 10:00" / Other: "ср, 26 мар в 09:00" */
export function formatNextSlot(isoString: string, timezone?: string): string {
  const date = new Date(isoString)
  const opts: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hour12: false }
  if (timezone) opts.timeZone = timezone

  const now = new Date()
  const dayFmt: Intl.DateTimeFormatOptions = { year: 'numeric', month: '2-digit', day: '2-digit' }
  if (timezone) dayFmt.timeZone = timezone

  const slotDay = new Intl.DateTimeFormat('sv-SE', dayFmt).format(date) // YYYY-MM-DD
  const todayDay = new Intl.DateTimeFormat('sv-SE', dayFmt).format(now)
  const tomorrowDate = new Date(now)
  tomorrowDate.setDate(tomorrowDate.getDate() + 1)
  const tomorrowDay = new Intl.DateTimeFormat('sv-SE', dayFmt).format(tomorrowDate)

  const time = new Intl.DateTimeFormat('ru-RU', opts).format(date)

  if (slotDay === todayDay) return `Сегодня в ${time}`
  if (slotDay === tomorrowDay) return `Завтра в ${time}`

  const datePart = new Intl.DateTimeFormat('ru-RU', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(timezone ? { timeZone: timezone } : {}),
  }).format(date)

  return `${datePart} в ${time}`
}

/** Time-only ("14:30") in the master's timezone — for availability slot chips. */
export function formatSlotTime(isoString: string, timezone?: string): string {
  const opts: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hour12: false }
  if (timezone) opts.timeZone = timezone
  return new Intl.DateTimeFormat('ru-RU', opts).format(new Date(isoString))
}

/**
 * Format 10-digit phone number (without +7 prefix) for display.
 * E.g. "9001234567" -> "(900) 123-45-67"
 */
export function formatPhone(digits: string): string {
  if (digits.length <= 3) return digits
  if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`
  if (digits.length <= 8) return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 8)}-${digits.slice(8, 10)}`
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** UUID v4 regex validation */
export function isValidUUID(value: string): boolean {
  return UUID_RE.test(value)
}

/**
 * Russian "день/дня/дней" plural agreement.
 *  - 1, 21, 31, …    → "день"
 *  - 2-4, 22-24, …    → "дня"
 *  - 5-20, 25-30, 11-14 (special) → "дней"
 *
 * The 11-14 special-case (mod-100 between 11 and 14 always uses "дней"
 * regardless of mod-10) is the gotcha that breaks naive (n % 10) implementations.
 */
export function pluralizeDays(n: number): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return 'день'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'дня'
  return 'дней'
}

/**
 * Render "last active" timestamp as a human label for master profile
 * "online" indicator. Returns `null` once the activity is older than
 * 24h — we don't surface "был(а) 3 дня назад", that reads as inactive
 * and hurts conversion more than silence does.
 *
 * Thresholds (kept stable — used by both `ProfileHero` and
 * `useMasterProfileData` for the "Онлайн" dot):
 *   - <5 min   → "Онлайн"
 *   - <60 min  → "Был(а) N мин назад"
 *   - <24 hr   → "Был(а) N ч назад"
 *   - else     → null (caller renders nothing)
 *
 * Note: `SocialProofChip` uses a DIFFERENT 30-min activity window with
 * its own copy because the social-proof signal carries a stronger
 * urgency cue ("active right now") than the profile "online dot".
 */
export function formatLastActive(iso: string): string | null {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60_000)
  if (mins < 5) return 'Онлайн'
  if (mins < 60) return `Был(а) ${mins} мин назад`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `Был(а) ${hours} ч назад`
  return null
}

/**
 * Compact messenger-style timestamp for a chat-inbox row:
 * "сейчас" / "Nм" / "Nч" / "вчера" / "dd.MM" / "dd.MM.yy".
 */
export function formatInboxTime(iso: string): string {
  const then = new Date(iso)
  const now = new Date()
  const diffMin = Math.floor((now.getTime() - then.getTime()) / 60_000)
  if (diffMin < 1) return 'сейчас'
  if (diffMin < 60) return `${diffMin}м`
  const diffHrs = Math.floor(diffMin / 60)
  const sameDay = then.toDateString() === now.toDateString()
  if (sameDay) return `${diffHrs}ч`
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (then.toDateString() === yesterday.toDateString()) return 'вчера'
  const sameYear = then.getFullYear() === now.getFullYear()
  return then.toLocaleDateString('ru-RU', sameYear
    ? { day: '2-digit', month: '2-digit' }
    : { day: '2-digit', month: '2-digit', year: '2-digit' })
}

/** ISO → "12 марта 2025", ru-RU long month. Used by reviews, receipts, etc. */
export function formatDateLong(iso: string): string {
  return new Date(iso).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

/** ISO → "12 мар 2025", ru-RU short month. Used by payouts, analytics. */
export function formatDateShort(iso: string): string {
  return new Date(iso).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

/**
 * Substitute quick-reply placeholders ({имя}/{услуга}/{дата}/{время}) from booking data.
 * Unknown/unresolved tokens are STRIPPED (never sent raw); collapses the resulting spaces.
 */
export function applyChatTemplate(text: string, vars: Record<string, string | undefined>): string {
  return text
    // Capture an optional preceding comma so an empty value doesn't leave "принять, !".
    .replace(/(\s*,)?\s*\{(имя|услуга|дата|время)\}/g, (_m, comma: string | undefined, key: string) => {
      const v = vars[key]
      return v ? `${comma ?? ''} ${v}` : '' // value present → keep comma + space; empty → drop token + comma
    })
    .replace(/\s+([.!?…])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

/**
 * Bucketed responsiveness phrasing (Airbnb/Booking-style — calmer + не геймится, чем точные минуты).
 * Returns the suffix to follow "Обычно отвечает ", e.g. "в течение часа".
 */
export function formatResponseBucket(minutes: number): string {
  if (minutes <= 60) return 'в течение часа'
  if (minutes <= 240) return 'за пару часов'
  return 'в течение дня'
}

/** "Иван Петров" → "ИП", up to 2 initials, uppercase. */
export function initials(name: string): string {
  return name.split(' ').map((w) => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase()
}
