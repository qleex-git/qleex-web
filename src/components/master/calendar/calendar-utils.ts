import { startOfWeek, addDays, format, parseISO, differenceInMinutes } from 'date-fns'
import { ru } from 'date-fns/locale'

// ── Constants ────────────────────────────────────────────────────────

export const HOUR_HEIGHT_PX = 60
export const MIN_BLOCK_HEIGHT_PX = 24
export const MAX_OVERLAP_COLUMNS = 4
export const DEFAULT_START_HOUR = 8
export const DEFAULT_END_HOUR = 22

// ── Types ────────────────────────────────────────────────────────────

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CLIENT_ARRIVED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW'

export interface CalendarBlock {
  id: string
  startsAt: Date
  endsAt: Date
  serviceTitle: string
  status: BookingStatus
  /** Booking origin (DIRECT/SEARCH/WALK_IN/RECURRING/SALON/…). WALK_IN = off-platform, badged. */
  source?: string
  clientName?: string
  price?: number
  column: number
  totalColumns: number
  hidden: boolean
  // Client CRM fields
  clientSegment?: 'NEW' | 'RETURNING' | 'LOYAL' | 'LAPSED'
  clientCompletedBookings?: number
  clientMaskedPhone?: string
  clientAvatarUrl?: string
  clientNote?: string
  lastVisitNotes?: string
  clientSignals?: string[]
  // Badge fields (C-1)
  riskLevel?: string
  unreadChatCount?: number
  paymentStatus?: string
  recurringBookingId?: string
  hasIntakeForm?: boolean
  intakeResponseSubmitted?: boolean
  clientAlert?: string
  // Live flow fields
  elapsedMinutes?: number
  isOverdue?: boolean
}

// ── Badge priority ────────────────────────────────────────��─────────

export interface Badge {
  key: string
  tier: 1 | 2 | 3
}

const INACTIVE_STATUSES: BookingStatus[] = ['CANCELLED', 'COMPLETED', 'NO_SHOW']

export function resolveBadges(block: CalendarBlock): Badge[] {
  if (INACTIVE_STATUSES.includes(block.status)) return []

  const badges: Badge[] = []

  // Tier 1 — Critical
  if (block.riskLevel === 'HIGH') badges.push({ key: 'risk-high', tier: 1 })
  if (block.paymentStatus === 'FAILED') badges.push({ key: 'payment-failed', tier: 1 })
  if ((block.unreadChatCount ?? 0) > 0) badges.push({ key: 'chat', tier: 1 })
  if (block.hasIntakeForm && !block.intakeResponseSubmitted) badges.push({ key: 'intake', tier: 1 })

  // Tier 2 — Important
  if (block.riskLevel === 'MEDIUM') badges.push({ key: 'risk-medium', tier: 2 })
  if (block.paymentStatus === 'PENDING' || block.paymentStatus === 'AUTHORIZED') badges.push({ key: 'payment-pending', tier: 2 })
  if (block.recurringBookingId) badges.push({ key: 'recurring', tier: 2 })

  // Tier 3 — Informational
  if (block.source === 'WALK_IN') badges.push({ key: 'walk-in', tier: 3 })
  if (block.paymentStatus === 'CAPTURED') badges.push({ key: 'payment-ok', tier: 3 })
  if (block.clientAlert) badges.push({ key: 'alert', tier: 3 })

  return badges
}

export function maxBadgesForHeight(heightPx: number): number {
  if (heightPx < 36) return 0
  if (heightPx < 48) return 1
  if (heightPx < 64) return 2
  return 4
}

export interface GridConfig {
  startHour: number
  endHour: number
  totalRows: number
  heightPx: number
}

export interface WorkingInterval {
  startMinute: number
  endMinute: number
}

// ── Timezone-aware wall-clock helpers ────────────────────────────────
// The calendar positions bookings by their wall-clock time. When the master's
// profile timezone differs from the browser's (travel, misconfigured OS, DST
// edge) reading getHours()/getMinutes() — browser-local — misplaces every block
// and can bucket a boundary booking on the wrong day. These read the wall clock
// in a given IANA zone; passing no zone falls back to browser-local so every
// existing caller (salon / week / 3-day views) is byte-for-byte unchanged.

/** Minutes since local midnight of `date` as read in `timeZone` (browser-local when omitted). */
export function wallMinutes(date: Date, timeZone?: string): number {
  if (!timeZone) return date.getHours() * 60 + date.getMinutes()
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date)
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '0')
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? '0')
  return h * 60 + m
}

/** Calendar-day key (YYYY-MM-DD) of `date` in `timeZone` (browser-local when omitted). */
export function dateKeyInTz(date: Date, timeZone?: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(date)
}

// ── Position math ────────────────────────────────────────────────────

// `hourHeight` parametrises the vertical density (B4). It defaults to the canonical
// HOUR_HEIGHT_PX so every existing caller (salon / 3-day / week views) is unchanged;
// only the solo day view passes a density-derived value.
export function bookingTopPx(startsAt: Date, gridStartHour: number, hourHeight: number = HOUR_HEIGHT_PX, timeZone?: string): number {
  const minutesSinceGridStart = wallMinutes(startsAt, timeZone) - (gridStartHour * 60)
  return Math.max(0, minutesSinceGridStart * (hourHeight / 60))
}

export function bookingHeightPx(startsAt: Date, endsAt: Date, hourHeight: number = HOUR_HEIGHT_PX): number {
  const durationMinutes = differenceInMinutes(endsAt, startsAt)
  return Math.max(durationMinutes * (hourHeight / 60), MIN_BLOCK_HEIGHT_PX)
}

// ── Overlap resolution ───────────────────────────────────────────────

function buildClusters(blocks: CalendarBlock[]): CalendarBlock[][] {
  if (blocks.length === 0) return []
  const sorted = [...blocks].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
  const clusters: CalendarBlock[][] = []
  // Wave 11a — `noUncheckedIndexedAccess`: array lookups are `T |
  // undefined`. Length-zero exits early, so index 0 is defined; the
  // for-loop invariant `i < sorted.length` proves every `sorted[i]` is
  // defined as well.
  let current: CalendarBlock[] = [sorted[0]!]
  let clusterEnd = sorted[0]!.endsAt

  for (let i = 1; i < sorted.length; i++) {
    const b = sorted[i]!
    if (b.startsAt < clusterEnd) {
      current.push(b)
      if (b.endsAt > clusterEnd) clusterEnd = b.endsAt
    } else {
      clusters.push(current)
      current = [b]
      clusterEnd = b.endsAt
    }
  }
  clusters.push(current)
  return clusters
}

function assignColumns(cluster: CalendarBlock[]): void {
  const columnEnds: Date[] = []

  for (const block of cluster) {
    let placed = false
    // Wave 11a — `columnEnds[col]` is `Date | undefined` under
    // `noUncheckedIndexedAccess`; loop bound `col < columnEnds.length`
    // proves every read is in-bounds.
    for (let col = 0; col < columnEnds.length; col++) {
      if (columnEnds[col]! <= block.startsAt) {
        block.column = col
        columnEnds[col] = block.endsAt
        placed = true
        break
      }
    }
    if (!placed) {
      block.column = columnEnds.length
      columnEnds.push(block.endsAt)
    }
  }

  const totalColumns = Math.min(columnEnds.length, MAX_OVERLAP_COLUMNS)
  for (const block of cluster) {
    block.totalColumns = totalColumns
    block.hidden = block.column >= MAX_OVERLAP_COLUMNS
  }
}

export function resolveOverlaps(blocks: CalendarBlock[]): CalendarBlock[] {
  const clusters = buildClusters(blocks)
  for (const cluster of clusters) {
    assignColumns(cluster)
  }
  return blocks
}

export function countHiddenInCluster(blocks: CalendarBlock[]): number {
  return blocks.filter(b => b.hidden).length
}

// ── Grid config ──────────────────────────────────────────────────────

export function computeGridConfig(
  schedule: { startTime: string; endTime: string } | null,
  bookings: { startsAt: Date; endsAt: Date }[],
  hourHeight: number = HOUR_HEIGHT_PX,
  timeZone?: string,
): GridConfig {
  let startHour = DEFAULT_START_HOUR
  let endHour = DEFAULT_END_HOUR

  if (schedule) {
    // Wave 11a — `"HH:MM".split(':').map(Number)` yields a 2-element
    // numeric tuple by shape, but TS sees `(number | undefined)[]` under
    // `noUncheckedIndexedAccess`. Schedule times are validated to
    // `HH:MM` upstream (TimeInput component), so the split shape is
    // guaranteed; `!`-assert past the strict-mode lookup.
    const [sh] = schedule.startTime.split(':').map(Number)
    const [eh, em] = schedule.endTime.split(':').map(Number)
    startHour = Math.min(startHour, sh!)
    endHour = Math.max(endHour, eh! + ((em ?? 0) > 0 ? 1 : 0))
  }

  for (const b of bookings) {
    const bStartMin = wallMinutes(b.startsAt, timeZone)
    const bEndMin = wallMinutes(b.endsAt, timeZone)
    const bStart = Math.floor(bStartMin / 60)
    const bEnd = Math.floor(bEndMin / 60) + (bEndMin % 60 > 0 ? 1 : 0)
    startHour = Math.min(startHour, Math.max(0, bStart - 1))
    endHour = Math.max(endHour, Math.min(24, bEnd + 1))
  }

  startHour = Math.max(0, startHour)
  endHour = Math.min(24, endHour)
  if (endHour <= startHour) endHour = startHour + 1

  const totalRows = endHour - startHour
  return { startHour, endHour, totalRows, heightPx: totalRows * hourHeight }
}

// ── Day/Week ranges ──────────────────────────────────────────────────

export function getDayRange(date: Date): { start: Date; end: Date } {
  const start = new Date(date)
  start.setHours(0, 0, 0, 0)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  return { start, end }
}

export function getWeekDays(date: Date): Date[] {
  const monday = startOfWeek(date, { weekStartsOn: 1, locale: ru })
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}

// ── Working intervals ────────────────────────────────────────────────

export function getWorkingIntervals(
  schedule: { dayOfWeek: string; startTime: string; endTime: string }[],
  date: Date,
): WorkingInterval[] {
  const dayNames = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']
  // Wave 11a — `Date.getDay()` returns 0..6 by spec; the 7-element
  // `dayNames` covers the full range. Same `HH:MM` invariant as
  // `computeGridConfig` above for the split-tuple.
  const dayName = dayNames[date.getDay()]!
  return schedule.filter(s => s.dayOfWeek === dayName).map(s => {
    const [sh, sm] = s.startTime.split(':').map(Number)
    const [eh, em] = s.endTime.split(':').map(Number)
    return { startMinute: sh! * 60 + sm!, endMinute: eh! * 60 + em! }
  })
}

// ── Clip blocks to day ───────────────────────────────────────────────

export function clipBlockToDay(block: CalendarBlock, dayStart: Date, dayEnd: Date): CalendarBlock | null {
  if (block.endsAt <= dayStart || block.startsAt >= dayEnd) return null
  return {
    ...block,
    startsAt: block.startsAt < dayStart ? dayStart : block.startsAt,
    endsAt: block.endsAt > dayEnd ? dayEnd : block.endsAt,
  }
}

// ── Block position helpers ───────────────────────────────────────────

export function blockLeftPercent(column: number, totalColumns: number): number {
  return (column / totalColumns) * 100
}

export function blockWidthPercent(totalColumns: number): number {
  return (1 / totalColumns) * 100 - 1
}

// ── Format helpers ───────────────────────────────────────────────────

export function formatDayLabel(date: Date): string {
  return format(date, 'EEEEEE, d MMMM', { locale: ru })
}

export function formatWeekLabel(date: Date): string {
  const days = getWeekDays(date)
  // Wave 11a \u2014 `getWeekDays` always returns a 7-element array (Array.from
  // with explicit length 7), so indices 0 and 6 are guaranteed.
  const start = format(days[0]!, 'd MMM', { locale: ru })
  const end = format(days[6]!, 'd MMM yyyy', { locale: ru })
  return `${start} \u2013 ${end}`
}

export function formatColumnHeader(date: Date): { day: string; num: string } {
  return { day: format(date, 'EEEEEE', { locale: ru }), num: format(date, 'd') }
}

export function formatBlockTime(date: Date): string {
  return format(date, 'HH:mm')
}

// ── Booking → CalendarBlock mapper ───────────────────────────────────

export function toCalendarBlock(booking: {
  id: string
  startsAt: string
  endsAt: string
  serviceTitle: string
  status: string
  source?: string | null
  client?: {
    name?: string
    riskLevel?: string
    alert?: string
    segment?: 'NEW' | 'RETURNING' | 'LOYAL' | 'LAPSED'
    completedBookings?: number
    maskedPhone?: string
    avatarUrl?: string
    note?: string
    lastVisitNotes?: string
    signals?: string[]
  } | null
  service?: { price?: number } | null
  unreadChatCount?: number
  paymentStatus?: string | null
  recurringBookingId?: string | null
  hasIntakeForm?: boolean
  intakeResponseSubmitted?: boolean
  elapsedMinutes?: number | null
  isOverdue?: boolean | null
}): CalendarBlock {
  return {
    id: booking.id,
    startsAt: parseISO(booking.startsAt),
    endsAt: parseISO(booking.endsAt),
    serviceTitle: booking.serviceTitle,
    status: booking.status as BookingStatus,
    source: booking.source ?? undefined,
    clientName: booking.client?.name ?? undefined,
    price: booking.service?.price ?? undefined,
    column: 0,
    totalColumns: 1,
    hidden: false,
    // Client CRM fields
    clientSegment: booking.client?.segment ?? undefined,
    clientCompletedBookings: booking.client?.completedBookings ?? undefined,
    clientMaskedPhone: booking.client?.maskedPhone ?? undefined,
    clientAvatarUrl: booking.client?.avatarUrl ?? undefined,
    clientNote: booking.client?.note ?? undefined,
    lastVisitNotes: booking.client?.lastVisitNotes ?? undefined,
    clientSignals: booking.client?.signals ?? undefined,
    // Badge fields
    riskLevel: booking.client?.riskLevel ?? undefined,
    unreadChatCount: booking.unreadChatCount ?? undefined,
    paymentStatus: booking.paymentStatus ?? undefined,
    recurringBookingId: booking.recurringBookingId ?? undefined,
    hasIntakeForm: booking.hasIntakeForm,
    intakeResponseSubmitted: booking.intakeResponseSubmitted,
    clientAlert: booking.client?.alert ?? undefined,
    // Live flow
    elapsedMinutes: booking.elapsedMinutes ?? undefined,
    isOverdue: booking.isOverdue ?? undefined,
  }
}

// ── Workload ────────────────────────────────────────────────────────

const WORKLOAD_ACTIVE_STATUSES: BookingStatus[] = ['PENDING', 'CONFIRMED', 'CLIENT_ARRIVED']

/**
 * Compute workload percentage: booked minutes / working minutes.
 * Only counts active statuses (PENDING, CONFIRMED, CLIENT_ARRIVED).
 * Returns null when no working time exists.
 */
export function computeWorkloadPercent(
  bookings: { startsAt: Date; endsAt: Date; status: BookingStatus }[],
  workingIntervals: WorkingInterval[],
): number | null {
  const workingMinutes = workingIntervals.reduce((sum, w) => sum + (w.endMinute - w.startMinute), 0)
  if (workingMinutes <= 0) return null

  let bookedMinutes = 0
  for (const b of bookings) {
    if (!WORKLOAD_ACTIVE_STATUSES.includes(b.status)) continue
    const bStartMin = b.startsAt.getHours() * 60 + b.startsAt.getMinutes()
    const bEndMin = b.endsAt.getHours() * 60 + b.endsAt.getMinutes()
    // Only count overlap with working intervals
    for (const w of workingIntervals) {
      const overlapStart = Math.max(bStartMin, w.startMinute)
      const overlapEnd = Math.min(bEndMin, w.endMinute)
      if (overlapEnd > overlapStart) bookedMinutes += overlapEnd - overlapStart
    }
  }

  return Math.min(100, Math.round((bookedMinutes / workingMinutes) * 100))
}

// ── Drag snap ───────────────────────────────────────────────────────

export const SLOT_SNAP_MINUTES = 15

/** Snap a minute value to the nearest SLOT_SNAP_MINUTES interval. */
export function snapToGrid(minutes: number): number {
  return Math.round(minutes / SLOT_SNAP_MINUTES) * SLOT_SNAP_MINUTES
}

/** Given a vertical pixel delta, return the time delta in minutes (density-aware). */
export function pxToMinutes(deltaPx: number, hourHeight: number = HOUR_HEIGHT_PX): number {
  return (deltaPx / hourHeight) * 60
}

// ── Resize (T0.7) ────────────────────────────────────────────────────
export const MIN_BOOKING_MINUTES = 15
export const MAX_BOOKING_MINUTES = 1440

/**
 * New duration (minutes) for an in-grid resize: current length + the dragged pixel delta
 * converted to minutes via the block's px-per-minute, snapped to the 15-min grid and clamped
 * to [minMinutes, maxMinutes]. pxPerMinute ≤ 0 is a no-op (returns current unchanged).
 */
export function computeResizedMinutes(
  currentMinutes: number,
  deltaPx: number,
  pxPerMinute: number,
  minMinutes: number = MIN_BOOKING_MINUTES,
  maxMinutes: number = MAX_BOOKING_MINUTES,
): number {
  // Guard non-finite too: `NaN <= 0` is false, so a NaN pxPerMinute (e.g. a zero-duration block →
  // heightPx / 0) would slip through and yield NaN → durationMinutes:null on the wire.
  if (!Number.isFinite(pxPerMinute) || pxPerMinute <= 0) return currentMinutes
  const snapped = snapToGrid(currentMinutes + deltaPx / pxPerMinute)
  return Math.min(maxMinutes, Math.max(minMinutes, snapped))
}

// ── Density (B4) ─────────────────────────────────────────────────────
// Vertical px-per-hour presets. The snap grid + topPx/heightPx all derive from the
// active value, so a denser view still snaps to 15-min and drags land correctly.
export type CalendarDensity = 'compact' | 'normal' | 'comfortable'

export const DENSITY_HOUR_HEIGHT: Record<CalendarDensity, number> = {
  compact: 40,
  normal: HOUR_HEIGHT_PX, // 60
  comfortable: 84,
}

export const DENSITY_ORDER: CalendarDensity[] = ['compact', 'normal', 'comfortable']

/** Statuses that should not be draggable. */
export const NON_DRAGGABLE_STATUSES: BookingStatus[] = ['CANCELLED', 'COMPLETED', 'NO_SHOW']

// ── Drag overlap detection (B3) ──────────────────────────────────────
// Fast client-side verdict for the green/red drag ghost. The DB gist EXCLUDE
// constraint (`WHERE status != 'CANCELLED'`) is the authoritative arbiter on
// commit; this mirrors it (every non-cancelled booking occupies its interval)
// for instant feedback, falling back to the server 409 on any mismatch.

export interface BookingInterval {
  /** epoch ms */
  start: number
  /** epoch ms */
  end: number
}

/** Half-open interval overlap: [startMs, endMs) hits any [iv.start, iv.end). */
export function hasIntervalConflict(startMs: number, endMs: number, intervals: BookingInterval[]): boolean {
  return intervals.some((iv) => startMs < iv.end && iv.start < endMs)
}

// ── Idle-gap detection (B5) ──────────────────────────────────────────
// The inverse of the slot algorithm: within the working intervals, the stretches
// NOT covered by a booking are the master's idle windows ("свободно N мин").

export interface FreeWindow {
  /** minutes since local midnight */
  startMinute: number
  endMinute: number
  durationMinutes: number
}

/**
 * Subtract booked minute-ranges from the working intervals and return the gaps
 * that are at least `minMinutes` long. Inputs are minutes-since-midnight; busy
 * ranges may overlap or be unsorted.
 */
export function computeFreeWindows(
  workingIntervals: WorkingInterval[],
  busy: { startMinute: number; endMinute: number }[],
  minMinutes = 30,
): FreeWindow[] {
  if (workingIntervals.length === 0) return []

  // Merge busy ranges so overlapping bookings collapse into one blocked span.
  const merged: { startMinute: number; endMinute: number }[] = []
  for (const b of [...busy].sort((a, b) => a.startMinute - b.startMinute)) {
    const last = merged[merged.length - 1]
    if (last && b.startMinute <= last.endMinute) {
      last.endMinute = Math.max(last.endMinute, b.endMinute)
    } else {
      merged.push({ startMinute: b.startMinute, endMinute: b.endMinute })
    }
  }

  const windows: FreeWindow[] = []
  for (const w of [...workingIntervals].sort((a, b) => a.startMinute - b.startMinute)) {
    let cursor = w.startMinute
    for (const b of merged) {
      if (b.endMinute <= cursor || b.startMinute >= w.endMinute) continue
      if (b.startMinute > cursor) {
        const end = Math.min(b.startMinute, w.endMinute)
        if (end - cursor >= minMinutes) windows.push({ startMinute: cursor, endMinute: end, durationMinutes: end - cursor })
      }
      cursor = Math.max(cursor, b.endMinute)
    }
    if (w.endMinute - cursor >= minMinutes) {
      windows.push({ startMinute: cursor, endMinute: w.endMinute, durationMinutes: w.endMinute - cursor })
    }
  }
  return windows
}

// ── Status → color mapping ───────────────────────────────────────────

export const STATUS_STYLES: Record<BookingStatus, { border: string; bg: string; extra?: string }> = {
  PENDING:         { border: 'border-l-state-warning', bg: 'bg-state-warning/10' },
  CONFIRMED:       { border: 'border-l-state-success', bg: 'bg-state-success/10' },
  CLIENT_ARRIVED:  { border: 'border-l-primary', bg: 'bg-primary/10' },
  COMPLETED:       { border: 'border-l-text-muted', bg: 'bg-surface-tinted/50', extra: 'opacity-60' },
  CANCELLED:       { border: 'border-l-state-error', bg: 'bg-state-error/5', extra: 'line-through opacity-40' },
  NO_SHOW:         { border: 'border-l-text-muted', bg: 'bg-surface-base', extra: 'opacity-40' },
}
