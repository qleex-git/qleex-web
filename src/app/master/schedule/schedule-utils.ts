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

/** One bookable window `HH:MM`–`HH:MM`. */
export type Interval = { startTime: string; endTime: string }

/**
 * One weekday row.
 *
 * `startTime`/`endTime` is the PRIMARY window; `extraIntervals` holds any
 * additional windows (split day — e.g. 09:00–13:00 + 15:00–19:00). The primary
 * pair is kept as a flat field on purpose: the salon editors
 * (`/master/salon/[id]`, `SalonMasterScheduleSheet`) are single-window and
 * read/write it directly, so they keep working untouched. Everything that must
 * see the WHOLE day goes through `dayIntervals()`.
 *
 * The backend accepts this natively — `UpsertScheduleDto.slots` is a flat
 * `List<ScheduleSlotDto>` with no uniqueness constraint on `dayOfWeek`, and
 * `MasterScheduleCommandService` groups by day (`newScheduleByDow`), so N rows
 * for one weekday ARE the split day.
 */
export type DaySchedule = { enabled: boolean; startTime: string; endTime: string; extraIntervals?: Interval[] }
export type Schedule = Record<string, DaySchedule>

/** A single `PUT /app/masters/me/schedule` slot row. */
export type ScheduleSlot = { dayOfWeek: string; startTime: string; endTime: string }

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
    // Copy the WHOLE day, split windows included — «на все дни» would otherwise
    // silently drop the afternoon half of a split source day. Deep-copied so a
    // later edit of one day can't mutate its siblings. The key is omitted for a
    // single-window source so plain days keep their minimal shape.
    const extras = (source.extraIntervals ?? []).map((iv) => ({ ...iv }))
    next[key] = {
      enabled: true,
      startTime: source.startTime,
      endTime: source.endTime,
      ...(extras.length > 0 ? { extraIntervals: extras } : {}),
    }
  }
  return next
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return (h ?? 0) * 60 + (m ?? 0)
}

/** Last representable wall-clock minute of a day: 23:59. 24:00 is NOT a time. */
const LAST_MINUTE_OF_DAY = 24 * 60 - 1

/**
 * Minutes-since-midnight → `HH:MM`.
 *
 * THROWS outside 0…1439 instead of formatting. `Math.floor(1440 / 60)` is 24, so
 * the naive version silently minted `"24:00"` — a string that looks like a time,
 * passes every minute-arithmetic check we have (`toMinutes('24:00') === 1440`, so
 * end > start and the overlap scan both hold), renders verbatim in TimeInput, and
 * only dies at the very end on the backend's `LocalTime` parse — taking the whole
 * full-replace PUT with it. Clamping would be just as bad: it would quietly return
 * a time the caller did not ask for. There is no correct value to return here, so
 * the helper refuses; callers are responsible for staying in range (see
 * `canAddInterval`), and this makes a future miscalculation fail at its source.
 */
function toHhmm(minutes: number): string {
  if (!Number.isInteger(minutes) || minutes < 0 || minutes > LAST_MINUTE_OF_DAY) {
    throw new RangeError(`toHhmm: ${minutes} is outside 0..${LAST_MINUTE_OF_DAY} (24:00 is not a time)`)
  }
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

// ── Split-day windows ────────────────────────────────────────────────────────

/** Every window of a day, primary first, in stored order (NOT sorted). */
export function dayIntervals(day: DaySchedule): Interval[] {
  return [{ startTime: day.startTime, endTime: day.endTime }, ...(day.extraIntervals ?? [])]
}

/** Default length of a freshly added window, and the gap left before it. */
const NEW_INTERVAL_MINUTES = 60
const NEW_INTERVAL_GAP_MINUTES = 60

/**
 * Is there room after the last window for one more (gap + length) inside the day?
 *
 * The bound is `<= 23:59`, not `<= 24:00`: a day ending at 22:00 leaves exactly
 * gap+length, which the old `<=` accepted and then produced a window ending at
 * minute 1440 — the non-existent "24:00" (see `toHhmm`).
 */
export function canAddInterval(day: DaySchedule): boolean {
  const lastEnd = Math.max(...dayIntervals(day).map((i) => toMinutes(i.endTime)))
  return lastEnd + NEW_INTERVAL_GAP_MINUTES + NEW_INTERVAL_MINUTES <= LAST_MINUTE_OF_DAY
}

/**
 * Append a window to a day, starting an hour after the current last one ends so
 * the result is valid (non-overlapping) without the master touching the clocks.
 * No-op (same reference) when the day is unknown or there is no room left.
 */
export function addDayInterval(schedule: Schedule, key: string): Schedule {
  const day = schedule[key]
  if (!day || !canAddInterval(day)) return schedule
  const lastEnd = Math.max(...dayIntervals(day).map((i) => toMinutes(i.endTime)))
  const start = lastEnd + NEW_INTERVAL_GAP_MINUTES
  // Second gate on the same invariant canAddInterval just checked: keep the
  // no-op contract (same reference) rather than letting toHhmm throw into a
  // React event handler if the two ever drift apart.
  if (start + NEW_INTERVAL_MINUTES > LAST_MINUTE_OF_DAY) return schedule
  return {
    ...schedule,
    [key]: {
      ...day,
      extraIntervals: [
        ...(day.extraIntervals ?? []),
        { startTime: toHhmm(start), endTime: toHhmm(start + NEW_INTERVAL_MINUTES) },
      ],
    },
  }
}

/**
 * Drop one window. Index 0 is the primary pair — removing it promotes the next
 * window into the primary slot. Removing the ONLY window is refused (the day
 * toggle is how you turn a day off), returning the same reference.
 */
export function removeDayInterval(schedule: Schedule, key: string, index: number): Schedule {
  const day = schedule[key]
  if (!day) return schedule
  const list = dayIntervals(day)
  if (list.length <= 1 || index < 0 || index >= list.length) return schedule
  const kept = list.filter((_, i) => i !== index)
  const [primary, ...extras] = kept as [Interval, ...Interval[]]
  return {
    ...schedule,
    [key]: { ...day, startTime: primary.startTime, endTime: primary.endTime, extraIntervals: extras },
  }
}

/** Edit one endpoint of one window. Index 0 = the primary pair. */
export function setDayIntervalTime(
  schedule: Schedule,
  key: string,
  index: number,
  field: 'startTime' | 'endTime',
  value: string,
): Schedule {
  const day = schedule[key]
  if (!day) return schedule
  if (index === 0) return { ...schedule, [key]: { ...day, [field]: value } }
  const extras = day.extraIntervals ?? []
  const at = index - 1
  if (at < 0 || at >= extras.length) return schedule
  return {
    ...schedule,
    [key]: { ...day, extraIntervals: extras.map((iv, i) => (i === at ? { ...iv, [field]: value } : iv)) },
  }
}

/**
 * Flatten the editor state into the PUT payload: enabled days only, every
 * window as its own row, sorted by start time within a day. The endpoint is a
 * FULL REPLACE — whatever is missing here is deleted server-side.
 */
export function scheduleToSlots(schedule: Schedule): ScheduleSlot[] {
  return DAYS.filter(({ key }) => schedule[key]?.enabled).flatMap(({ key }) =>
    dayIntervals(schedule[key]!)
      .slice()
      .sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime))
      .map((iv) => ({ dayOfWeek: key, startTime: iv.startTime, endTime: iv.endTime })),
  )
}

/**
 * Read-side counterpart of the split day: group the server's slot rows into ONE
 * formatted label per weekday — «09:00 – 13:00, 15:00 – 19:00». Every surface
 * that shows a master's week must go through this; keying a Map by `dayOfWeek`
 * directly silently keeps only the LAST window of a split day (and rendering the
 * rows raw produces duplicate React keys). Seconds are trimmed, windows sorted,
 * weekdays returned in Mon…Sun order.
 */
export function groupScheduleHours(slots: ScheduleSlot[]): Map<string, string> {
  // "09:00:00" → "09:00"; "09:00" untouched (a blanket /:\d{2}$/ strip would
  // eat the minutes of an already-short value).
  const trim = (t: string) => t.split(':').slice(0, 2).join(':')
  const out = new Map<string, string>()
  for (const { key } of DAYS) {
    const windows = slots
      .filter((s) => s.dayOfWeek === key)
      .slice()
      .sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime))
      .map((s) => `${trim(s.startTime)} – ${trim(s.endTime)}`)
    if (windows.length > 0) out.set(key, windows.join(', '))
  }
  return out
}

/**
 * Human preview of the slots that WILL be sent — «Пн–Пт · 10:00–20:00».
 * Consecutive weekdays with identical windows collapse into one range so the
 * onboarding preview stays one or two lines instead of seven.
 */
export function summarizeSlots(slots: ScheduleSlot[]): string[] {
  const byDay = new Map<string, string>()
  for (const { key } of DAYS) {
    const windows = slots
      .filter((s) => s.dayOfWeek === key)
      .slice()
      .sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime))
      .map((s) => `${s.startTime}–${s.endTime}`)
    if (windows.length > 0) byDay.set(key, windows.join(', '))
  }

  const lines: string[] = []
  let run: { label: string; lastLabel: string; text: string } | null = null
  const flush = () => {
    if (!run) return
    const days = run.label === run.lastLabel ? run.label : `${run.label}–${run.lastLabel}`
    lines.push(`${days} · ${run.text}`)
    run = null
  }
  for (const { key, label } of DAYS) {
    const text = byDay.get(key)
    if (!text) { flush(); continue }
    if (run && run.text === text) run.lastLabel = label
    else { flush(); run = { label, lastLabel: label, text } }
  }
  flush()
  return lines
}

export interface ScheduleValidation {
  valid: boolean
  /** First user-facing problem, ready to render. Empty string when valid. */
  error: string
  /**
   * WHICH window the message is about, so the editor can put `aria-invalid` +
   * `aria-describedby` on the offending TimeInput instead of dropping an
   * unattached sentence at the bottom of the form. `intervalIndex` is the
   * STORED index (0 = the primary pair) — the same index the editor renders and
   * `setDayIntervalTime` accepts. Absent when the problem is not about a
   * specific window (e.g. «no working day at all»).
   */
  field?: { dayKey: string; intervalIndex: number }
}

/**
 * Client-side guard mirrored from the KMP mobile editor + the backend contract:
 * at least one working day, and every window of every enabled day must have
 * endTime strictly after startTime (no zero-length / inverted rows). Since a day
 * can now hold several windows (split day), windows of the same day must also
 * not overlap — the backend rejects overlapping rows (BE c7ef3190), and the slot
 * engine would otherwise offer the same minute twice. Runs before the confirm dialog
 * so a fat-fingered 18:00–09:00 (or a silently narrowed day) never reaches
 * replaceSchedule — which server-side auto-cancels out-of-hours bookings and
 * recurring breaks.
 */
export function validateWeeklySchedule(schedule: Schedule): ScheduleValidation {
  const enabled = DAYS.filter(({ key }) => schedule[key]?.enabled)
  if (enabled.length === 0) {
    return { valid: false, error: 'Включите хотя бы один рабочий день' }
  }
  for (const { key, label } of enabled) {
    const intervals = dayIntervals(schedule[key]!)
    for (let i = 0; i < intervals.length; i++) {
      const iv = intervals[i]!
      if (toMinutes(iv.endTime) <= toMinutes(iv.startTime)) {
        return {
          valid: false,
          error: `${label}: конец рабочего дня должен быть позже начала`,
          field: { dayKey: key, intervalIndex: i },
        }
      }
    }
    // Sort a COPY that remembers where each window came from: the message points
    // at the later of the two overlapping windows, and the editor can only
    // highlight a window by its stored index.
    const sorted = intervals
      .map((iv, index) => ({ iv, index }))
      .sort((a, b) => toMinutes(a.iv.startTime) - toMinutes(b.iv.startTime))
    for (let i = 1; i < sorted.length; i++) {
      if (toMinutes(sorted[i]!.iv.startTime) < toMinutes(sorted[i - 1]!.iv.endTime)) {
        return {
          valid: false,
          error: `${label}: интервалы не должны пересекаться`,
          field: { dayKey: key, intervalIndex: sorted[i]!.index },
        }
      }
    }
  }
  return { valid: true, error: '' }
}

// ── Booking impact of a schedule change ──────────────────────────────────────

/**
 * The subset of a `Booking` this module needs. Deliberately structural (not the
 * generated `Booking`) so the pure helpers stay testable without a full DTO and
 * so a schema change cannot silently widen what the impact preview reads.
 */
export interface ImpactBooking {
  id: string
  /** ISO instant. */
  startsAt: string
  /** ISO instant. */
  endsAt: string
  status: string
  clientName?: string | undefined
  serviceTitle?: string | undefined
}

/**
 * The two statuses the backend auto-cancels on a schedule replace
 * (`MasterScheduleCommandService.cancelBookingsOutsideNewSchedule` passes exactly
 * `listOf(PENDING, CONFIRMED)`). Anything else — including `CLIENT_ARRIVED` —
 * is left alone server-side and must not be counted, or the preview would
 * promise damage that never happens.
 */
const AUTO_CANCELLABLE_STATUSES = new Set(['PENDING', 'CONFIRMED'])

const WEEKDAY_BY_INTL_NAME: Record<string, string> = {
  Monday: 'MONDAY', Tuesday: 'TUESDAY', Wednesday: 'WEDNESDAY', Thursday: 'THURSDAY',
  Friday: 'FRIDAY', Saturday: 'SATURDAY', Sunday: 'SUNDAY',
}

/**
 * An instant, seen from the MASTER's timezone: calendar date, weekday key and
 * wall-clock minutes.
 *
 * The server does this conversion with `profile.timezone`
 * (`booking.startsAt.atZone(zone)`), NOT with the device clock. Reproducing it
 * with plain `Date` getters would make the preview disagree with the server for
 * any master travelling or working from a different zone than their profile —
 * exactly the случай where a wrong count is most damaging.
 */
function zonedParts(iso: string, timezone: string): { date: string; weekday: string; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    weekday: 'long',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(iso))
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  const hour = Number(get('hour'))
  const minute = Number(get('minute'))
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    weekday: WEEKDAY_BY_INTL_NAME[get('weekday')] ?? '',
    minutes: hour * 60 + minute,
  }
}

/** `HH:MM` of an instant in the master's timezone — for the affected-booking list. */
function zonedTimeLabel(iso: string, timezone: string): string {
  const { minutes } = zonedParts(iso, timezone)
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

function activeBookings(bookings: readonly ImpactBooking[]): ImpactBooking[] {
  return bookings.filter((b) => AUTO_CANCELLABLE_STATUSES.has(b.status))
}

/**
 * Which of `bookings` a `PUT /app/masters/me/schedule` with THIS schedule would
 * auto-cancel.
 *
 * Line-for-line mirror of the server rule: a booking survives only if some
 * window of its weekday fully contains `[startTime, endTime]` (inclusive at both
 * ends — the server uses `!isBefore(slot.start) && !isAfter(slot.end)`); a
 * weekday with no windows cancels everything on it.
 *
 * Known divergences, deliberately NOT papered over — the caller must scope the
 * claim it makes to the master accordingly:
 *  - only the bookings actually passed in are considered (the caller decides the
 *    horizon; the server scans up to `maxAdvanceDays` and caps at 1000);
 *  - recurring SERIES that stop fitting are cancelled too, and are a different
 *    entity that this list does not enumerate.
 */
export function bookingsOutsideSchedule(
  bookings: readonly ImpactBooking[],
  schedule: Schedule,
  timezone: string,
): ImpactBooking[] {
  return activeBookings(bookings).filter((b) => {
    const start = zonedParts(b.startsAt, timezone)
    const end = zonedParts(b.endsAt, timezone)
    const day = schedule[start.weekday]
    if (!day?.enabled) return true
    return !dayIntervals(day).some(
      (iv) => start.minutes >= toMinutes(iv.startTime) && end.minutes <= toMinutes(iv.endTime),
    )
  })
}

/** Active bookings whose master-timezone calendar date is `dateStr` (`YYYY-MM-DD`). */
export function bookingsOnDate(
  bookings: readonly ImpactBooking[],
  dateStr: string,
  timezone: string,
): ImpactBooking[] {
  return activeBookings(bookings).filter((b) => zonedParts(b.startsAt, timezone).date === dateStr)
}

/**
 * Active bookings on `dateStr` that would fall outside a CUSTOM_HOURS window.
 * Same containment rule as the weekly windows.
 */
export function bookingsOutsideWindow(
  bookings: readonly ImpactBooking[],
  dateStr: string,
  startTime: string,
  endTime: string,
  timezone: string,
): ImpactBooking[] {
  return bookingsOnDate(bookings, dateStr, timezone).filter((b) => {
    const start = zonedParts(b.startsAt, timezone)
    const end = zonedParts(b.endsAt, timezone)
    return !(start.minutes >= toMinutes(startTime) && end.minutes <= toMinutes(endTime))
  })
}

/**
 * «24 июл, 10:00 — Анна» for the confirm dialog. Falls back to the service
 * title, then to nothing at all: the client name is optional on `BookingDto`
 * (privacy-gated), and inventing a placeholder like «клиент» would read as data.
 */
export function formatAffectedBooking(b: ImpactBooking, timezone: string): string {
  const when = `${formatDate(zonedParts(b.startsAt, timezone).date)}, ${zonedTimeLabel(b.startsAt, timezone)}`
  const who = b.clientName?.trim() || b.serviceTitle?.trim()
  return who ? `${when} — ${who}` : when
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

/* ── Month paging for the exception calendar ─────────────────────────────────
 *
 * The window used to be a hard-coded rolling 30 days, so a разовый выходной 40
 * days out could not be entered at all. Paging by calendar month replaces it.
 *
 * The bounds are the SERVER's, not invented here
 * (`MasterScheduleCommandService.upsertScheduleException`):
 *   • a date before today in the master's timezone → 409;
 *   • a NEW date once 365 rows are stored → 409 (a cap on the COUNT of rows);
 *   • no forward horizon whatsoever — any future date is accepted.
 * So the UI blocks backwards paging and the 365th row, and deliberately puts no
 * ceiling on forward paging.
 *
 * All arithmetic is UTC-on-a-date-string, matching `addDays`/`formatDate` above:
 * these are calendar dates, never instants, and a local-time `Date` would shift
 * them a day either way west/east of UTC.
 */

/** Server-side cap on stored exceptions per master. */
export const MAX_SCHEDULE_EXCEPTIONS = 365

/** Monday-first column headers — the RU week starts on Monday. */
export const WEEKDAY_HEADERS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] as const

/** `'2026-07-21'` → `'2026-07'`. */
export function monthOf(dateStr: string): string {
  return dateStr.slice(0, 7)
}

/** Steps a `'YYYY-MM'` key by whole months, carrying across the year boundary. */
export function addMonths(monthKey: string, n: number): string {
  const [y, m] = monthKey.split('-').map(Number)
  // Month index is 0-based inside Date; `m! - 1 + n` may fall outside 0..11 and
  // Date.UTC normalises the carry for us.
  const d = new Date(Date.UTC(y!, m! - 1 + n, 1))
  return d.toISOString().slice(0, 7)
}

/** Every date of the month, in order. Leap Februaries come out at 29 by construction. */
export function monthDays(monthKey: string): string[] {
  const [y, m] = monthKey.split('-').map(Number)
  // Day 0 of the NEXT month is the last day of this one.
  const length = new Date(Date.UTC(y!, m!, 0)).getUTCDate()
  return Array.from({ length }, (_, i) => `${monthKey}-${String(i + 1).padStart(2, '0')}`)
}

/** `'2026-07'` → `'июль 2026'`. */
export function formatMonthLabel(monthKey: string): string {
  const d = new Date(`${monthKey}-01T00:00:00Z`)
  return d.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    // ru-RU renders «июль 2026 г.»; the «г.» is noise in a two-arrow pager.
    .replace(/\s*г\.$/, '')
}

/**
 * How many blank cells precede `dateStr` in a Monday-first 7-column grid.
 * `getUTCDay()` is Sunday-based (0), so Sunday maps to 6 and Monday to 0.
 */
export function leadingBlanks(dateStr: string): number {
  const day = new Date(dateStr + 'T00:00:00Z').getUTCDay()
  return (day + 6) % 7
}
