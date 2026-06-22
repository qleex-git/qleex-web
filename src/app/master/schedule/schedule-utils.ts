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
