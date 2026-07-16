import type { ScheduleExceptionType } from '@/types/api'

export const DAYS = [
  { key: 'MONDAY', label: 'Пн' },
  { key: 'TUESDAY', label: 'Вт' },
  { key: 'WEDNESDAY', label: 'Ср' },
  { key: 'THURSDAY', label: 'Чт' },
  { key: 'FRIDAY', label: 'Пт' },
  { key: 'SATURDAY', label: 'Сб' },
  { key: 'SUNDAY', label: 'Вс' },
]

export const BUFFER_PRESETS = [0, 5, 10, 15, 30, 60]

// feature #13 — anti-burnout daily booking cap presets. 0 = «Без лимита» (stored as NULL).
export const MAX_BOOKINGS_PRESETS = [0, 3, 5, 8, 10, 15]

export type DaySchedule = { enabled: boolean; startTime: string; endTime: string }
export type Schedule = Record<string, DaySchedule>

export interface ExceptionEntry {
  id: string
  date: string
  type: ScheduleExceptionType
  startTime?: string
  endTime?: string
  note?: string
}

export function defaultSchedule(): Schedule {
  return Object.fromEntries(
    DAYS.map(({ key }) => [key, { enabled: false, startTime: '09:00', endTime: '18:00' }])
  )
}

/** Day-enum keys for the Mon–Fri weekday block, in calendar order (DAYS is Mon…Sun). */
export const WEEKDAY_KEYS: string[] = DAYS.slice(0, 5).map(({ key }) => key)

/**
 * Copy one day's working hours onto a set of target days, enabling each target.
 * Pure — returns a NEW Schedule and never mutates its input (including the
 * source entry). Backs the weekly-editor "применить на все дни / на будни" bulk
 * action: the source is the row the master tapped; targets are all days or the
 * weekday block. No-op (returns the same reference) when the source day is absent.
 */
export function applyHoursToSchedule(
  schedule: Schedule,
  sourceKey: string,
  targetKeys: readonly string[],
): Schedule {
  const source = schedule[sourceKey]
  if (!source) return schedule
  const next: Schedule = { ...schedule }
  for (const key of targetKeys) {
    next[key] = { enabled: true, startTime: source.startTime, endTime: source.endTime }
  }
  return next
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return (h ?? 0) * 60 + (m ?? 0)
}

export interface ScheduleValidation {
  valid: boolean
  /** First user-facing problem, ready to render. Empty string when valid. */
  error: string
}

/**
 * Client-side guard mirrored from the KMP mobile editor + the backend contract:
 * at least one working day, and every enabled day must have endTime strictly
 * after startTime (no zero-length / inverted rows). The web editor is one
 * interval per day, so there is no intra-day overlap case to check. Runs before
 * the confirm dialog so a fat-fingered 18:00–09:00 (or a silently narrowed day)
 * never reaches replaceSchedule — which server-side auto-cancels out-of-hours
 * bookings and recurring breaks.
 */
export function validateWeeklySchedule(schedule: Schedule): ScheduleValidation {
  const enabled = DAYS.filter(({ key }) => schedule[key]?.enabled)
  if (enabled.length === 0) {
    return { valid: false, error: 'Включите хотя бы один рабочий день' }
  }
  for (const { key, label } of enabled) {
    const day = schedule[key]!
    if (toMinutes(day.endTime) <= toMinutes(day.startTime)) {
      return { valid: false, error: `${label}: конец рабочего дня должен быть позже начала` }
    }
  }
  return { valid: true, error: '' }
}

export function todayStr(): string {
  // Wave 11a — `String.prototype.split` always returns at least one
  // element; under `noUncheckedIndexedAccess` `[0]` is `string | undefined`
  // anyway, so explicit assert.
  return new Date().toISOString().split('T')[0]!
}

export function addDays(dateStr: string, n: number): string {
  const d = new Date(dateStr + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().split('T')[0]!
}

export function formatDate(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00Z')
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', timeZone: 'UTC' })
}

export function formatWeekday(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00Z')
  return d.toLocaleDateString('ru-RU', { weekday: 'short', timeZone: 'UTC' })
}

export function formatBlockTime(iso: string) {
  return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
}
