import { describe, it, expect } from 'vitest'
import {
  bookingTopPx, bookingHeightPx, resolveOverlaps, computeGridConfig,
  getDayRange, getWeekDays, getWorkingIntervals, clipBlockToDay,
  blockLeftPercent, blockWidthPercent, formatBlockTime,
  toCalendarBlock, resolveBadges, maxBadgesForHeight, computeResizedMinutes,
  computeWorkloadPercent, snapToGrid, pxToMinutes,
  hasIntervalConflict, computeFreeWindows,
  HOUR_HEIGHT_PX, MIN_BLOCK_HEIGHT_PX, MAX_OVERLAP_COLUMNS,
  type CalendarBlock, type BookingStatus, type WorkingInterval,
  type BookingInterval,
} from '../calendar-utils'

function makeBlock(id: string, startH: number, startM: number, endH: number, endM: number, status = 'CONFIRMED'): CalendarBlock {
  const base = new Date(2026, 3, 4) // Apr 4 2026
  return {
    id,
    startsAt: new Date(base.getFullYear(), base.getMonth(), base.getDate(), startH, startM),
    endsAt: new Date(base.getFullYear(), base.getMonth(), base.getDate(), endH, endM),
    serviceTitle: `Service ${id}`,
    status: status as CalendarBlock['status'],
    column: 0,
    totalColumns: 1,
    hidden: false,
  }
}

// ── Position math ────────────────────────────────────────────────────

describe('bookingTopPx', () => {
  it('booking at grid start = 0px', () => {
    const date = new Date(2026, 3, 4, 9, 0)
    expect(bookingTopPx(date, 9)).toBe(0)
  })

  it('booking 1 hour after grid start = HOUR_HEIGHT_PX', () => {
    const date = new Date(2026, 3, 4, 10, 0)
    expect(bookingTopPx(date, 9)).toBe(HOUR_HEIGHT_PX)
  })

  it('booking 30 min after grid start = half HOUR_HEIGHT_PX', () => {
    const date = new Date(2026, 3, 4, 9, 30)
    expect(bookingTopPx(date, 9)).toBe(HOUR_HEIGHT_PX / 2)
  })

  it('booking before grid start clamps to 0', () => {
    const date = new Date(2026, 3, 4, 7, 0)
    expect(bookingTopPx(date, 9)).toBe(0)
  })
})

describe('bookingHeightPx', () => {
  it('60 min booking = HOUR_HEIGHT_PX', () => {
    const start = new Date(2026, 3, 4, 10, 0)
    const end = new Date(2026, 3, 4, 11, 0)
    expect(bookingHeightPx(start, end)).toBe(HOUR_HEIGHT_PX)
  })

  it('5 min booking = MIN_BLOCK_HEIGHT_PX (clamped)', () => {
    const start = new Date(2026, 3, 4, 10, 0)
    const end = new Date(2026, 3, 4, 10, 5)
    expect(bookingHeightPx(start, end)).toBe(MIN_BLOCK_HEIGHT_PX)
  })

  it('120 min booking = 2 * HOUR_HEIGHT_PX', () => {
    const start = new Date(2026, 3, 4, 10, 0)
    const end = new Date(2026, 3, 4, 12, 0)
    expect(bookingHeightPx(start, end)).toBe(2 * HOUR_HEIGHT_PX)
  })
})

// ── Overlap resolution ───────────────────────────────────────────────

describe('resolveOverlaps', () => {
  it('0 blocks = empty', () => {
    expect(resolveOverlaps([])).toEqual([])
  })

  it('1 block = column 0, totalColumns 1', () => {
    const blocks = [makeBlock('a', 10, 0, 11, 0)]
    resolveOverlaps(blocks)
    expect(blocks[0]!.column).toBe(0)
    expect(blocks[0]!.totalColumns).toBe(1)
    expect(blocks[0]!.hidden).toBe(false)
  })

  it('2 non-overlapping blocks = both column 0', () => {
    const blocks = [makeBlock('a', 10, 0, 11, 0), makeBlock('b', 11, 0, 12, 0)]
    resolveOverlaps(blocks)
    expect(blocks[0]!.column).toBe(0)
    expect(blocks[1]!.column).toBe(0)
  })

  it('2 overlapping blocks = columns 0 and 1', () => {
    const blocks = [makeBlock('a', 10, 0, 11, 0), makeBlock('b', 10, 30, 11, 30)]
    resolveOverlaps(blocks)
    expect(blocks[0]!.column).toBe(0)
    expect(blocks[1]!.column).toBe(1)
    expect(blocks[0]!.totalColumns).toBe(2)
    expect(blocks[1]!.totalColumns).toBe(2)
  })

  it('3 overlapping blocks = columns 0, 1, 2', () => {
    const blocks = [
      makeBlock('a', 10, 0, 11, 0),
      makeBlock('b', 10, 0, 11, 0),
      makeBlock('c', 10, 0, 11, 0),
    ]
    resolveOverlaps(blocks)
    const cols = blocks.map(b => b.column).sort()
    expect(cols).toEqual([0, 1, 2])
    expect(blocks[0]!.totalColumns).toBe(3)
  })

  it('nested overlap: A contains B', () => {
    const blocks = [makeBlock('a', 9, 0, 12, 0), makeBlock('b', 10, 0, 11, 0)]
    resolveOverlaps(blocks)
    expect(blocks[0]!.column).toBe(0)
    expect(blocks[1]!.column).toBe(1)
    expect(blocks[0]!.totalColumns).toBe(2)
  })

  it('adjacent non-overlapping: A ends when B starts', () => {
    const blocks = [makeBlock('a', 10, 0, 11, 0), makeBlock('b', 11, 0, 12, 0)]
    resolveOverlaps(blocks)
    // Should NOT overlap — both in column 0
    expect(blocks[0]!.column).toBe(0)
    expect(blocks[1]!.column).toBe(0)
    expect(blocks[0]!.totalColumns).toBe(1)
  })

  it('5+ overlapping: excess marked hidden', () => {
    const blocks = Array.from({ length: 6 }, (_, i) => makeBlock(`b${i}`, 10, 0, 11, 0))
    resolveOverlaps(blocks)
    const visible = blocks.filter(b => !b.hidden)
    const hidden = blocks.filter(b => b.hidden)
    expect(visible.length).toBe(MAX_OVERLAP_COLUMNS)
    expect(hidden.length).toBe(2)
  })
})

// ── Grid config ──────────────────────────────────────────────────────

describe('computeGridConfig', () => {
  it('default 08-22 with no schedule or bookings', () => {
    const cfg = computeGridConfig(null, [])
    expect(cfg.startHour).toBe(8)
    expect(cfg.endHour).toBe(22)
    expect(cfg.totalRows).toBe(14)
  })

  it('schedule 09-18 stays within defaults', () => {
    const cfg = computeGridConfig({ startTime: '09:00', endTime: '18:00' }, [])
    expect(cfg.startHour).toBe(8)
    expect(cfg.endHour).toBe(22)
  })

  it('booking at 07:30 expands grid start to 06', () => {
    const cfg = computeGridConfig(null, [
      { startsAt: new Date(2026, 3, 4, 7, 30), endsAt: new Date(2026, 3, 4, 8, 30) },
    ])
    expect(cfg.startHour).toBe(6)
  })

  it('booking ending at 23:30 expands grid end to 24', () => {
    const cfg = computeGridConfig(null, [
      { startsAt: new Date(2026, 3, 4, 22, 0), endsAt: new Date(2026, 3, 4, 23, 30) },
    ])
    expect(cfg.endHour).toBe(24)
  })

  it('no schedule + no bookings uses defaults', () => {
    const cfg = computeGridConfig(null, [])
    expect(cfg.startHour).toBe(8)
    expect(cfg.endHour).toBe(22)
  })
})

// ── Day/Week ranges ──────────────────────────────────────────────────

describe('getDayRange', () => {
  it('returns midnight-to-midnight', () => {
    const { start, end } = getDayRange(new Date(2026, 3, 4, 15, 30))
    expect(start.getHours()).toBe(0)
    expect(end.getDate()).toBe(5)
    expect(end.getHours()).toBe(0)
  })
})

describe('getWeekDays', () => {
  it('returns 7 days starting Monday', () => {
    const days = getWeekDays(new Date(2026, 3, 4)) // Saturday Apr 4
    expect(days.length).toBe(7)
    expect(days[0]!.getDay()).toBe(1) // Monday
    expect(days[6]!.getDay()).toBe(0) // Sunday
  })
})

// ── Working intervals ────────────────────────────────────────────────

describe('getWorkingIntervals', () => {
  const schedule = [
    { dayOfWeek: 'MONDAY', startTime: '09:00', endTime: '18:00' },
    { dayOfWeek: 'TUESDAY', startTime: '10:00', endTime: '19:00' },
  ]

  it('returns interval for matching day', () => {
    const monday = new Date(2026, 2, 30) // Mon Mar 30
    const intervals = getWorkingIntervals(schedule, monday)
    expect(intervals).toEqual([{ startMinute: 540, endMinute: 1080 }])
  })

  it('returns empty for non-working day', () => {
    const sunday = new Date(2026, 3, 5) // Sun Apr 5
    expect(getWorkingIntervals(schedule, sunday)).toEqual([])
  })
})

// ── Clip blocks to day ───────────────────────────────────────────────

describe('clipBlockToDay', () => {
  const dayStart = new Date(2026, 3, 4, 0, 0)
  const dayEnd = new Date(2026, 3, 5, 0, 0)

  it('fully inside day = unchanged', () => {
    const block = makeBlock('a', 10, 0, 11, 0)
    const clipped = clipBlockToDay(block, dayStart, dayEnd)
    expect(clipped).not.toBeNull()
    expect(clipped!.startsAt).toEqual(block.startsAt)
  })

  it('fully outside day = null', () => {
    const block = makeBlock('a', 10, 0, 11, 0)
    const prevDay = new Date(2026, 3, 3, 0, 0)
    const prevDayEnd = new Date(2026, 3, 4, 0, 0)
    // block is on Apr 4, clipping to Apr 3 day
    expect(clipBlockToDay(block, prevDay, prevDayEnd)).toBeNull()
  })

  it('spanning midnight gets clipped', () => {
    const block: CalendarBlock = {
      ...makeBlock('a', 23, 0, 23, 0),
      endsAt: new Date(2026, 3, 5, 1, 0), // ends 01:00 next day
    }
    const clipped = clipBlockToDay(block, dayStart, dayEnd)
    expect(clipped).not.toBeNull()
    expect(clipped!.endsAt).toEqual(dayEnd)
  })
})

// ── Block position helpers ───────────────────────────────────────────

describe('blockLeftPercent / blockWidthPercent', () => {
  it('single column: left=0, width=99', () => {
    expect(blockLeftPercent(0, 1)).toBe(0)
    expect(blockWidthPercent(1)).toBe(99)
  })

  it('2 columns: col 0 = 0%, col 1 = 50%', () => {
    expect(blockLeftPercent(0, 2)).toBe(0)
    expect(blockLeftPercent(1, 2)).toBe(50)
    expect(blockWidthPercent(2)).toBe(49)
  })
})

// ── Format helpers ───────────────────────────────────────────────────

describe('formatBlockTime', () => {
  it('formats as HH:mm', () => {
    expect(formatBlockTime(new Date(2026, 3, 4, 14, 30))).toBe('14:30')
  })
})

// ── toCalendarBlock mapper ───────────────────────────────────────────

describe('toCalendarBlock', () => {
  it('maps booking DTO to CalendarBlock', () => {
    const block = toCalendarBlock({
      id: 'b1',
      startsAt: '2026-04-04T10:00:00.000Z',
      endsAt: '2026-04-04T11:00:00.000Z',
      serviceTitle: 'Маникюр',
      status: 'CONFIRMED',
      client: { name: 'Анна' },
    })
    expect(block.id).toBe('b1')
    expect(block.serviceTitle).toBe('Маникюр')
    expect(block.clientName).toBe('Анна')
    expect(block.status).toBe('CONFIRMED')
    expect(block.column).toBe(0)
    expect(block.totalColumns).toBe(1)
    expect(block.hidden).toBe(false)
  })

  it('handles missing client', () => {
    const block = toCalendarBlock({
      id: 'b2',
      startsAt: '2026-04-04T10:00:00.000Z',
      endsAt: '2026-04-04T11:00:00.000Z',
      serviceTitle: 'Стрижка',
      status: 'PENDING',
    })
    expect(block.clientName).toBeUndefined()
  })

  it('maps badge fields from booking', () => {
    const block = toCalendarBlock({
      id: 'b3',
      startsAt: '2026-04-04T10:00:00.000Z',
      endsAt: '2026-04-04T11:00:00.000Z',
      serviceTitle: 'Маникюр',
      status: 'CONFIRMED',
      client: { name: 'Анна', riskLevel: 'HIGH', alert: 'VIP' },
      unreadChatCount: 3,
      paymentStatus: 'CAPTURED',
      recurringBookingId: 'rec-1',
      hasIntakeForm: true,
      intakeResponseSubmitted: false,
    })
    expect(block.riskLevel).toBe('HIGH')
    expect(block.unreadChatCount).toBe(3)
    expect(block.paymentStatus).toBe('CAPTURED')
    expect(block.recurringBookingId).toBe('rec-1')
    expect(block.hasIntakeForm).toBe(true)
    expect(block.intakeResponseSubmitted).toBe(false)
    expect(block.clientAlert).toBe('VIP')
  })

  it('maps WALK_IN source', () => {
    const block = toCalendarBlock({
      id: 'b4',
      startsAt: '2026-04-04T10:00:00.000Z',
      endsAt: '2026-04-04T11:00:00.000Z',
      serviceTitle: 'Маникюр',
      status: 'CONFIRMED',
      source: 'WALK_IN',
    })
    expect(block.source).toBe('WALK_IN')
  })
})

// ── Badge priority (C-1) ────────────────────────────────────────────

describe('resolveBadges', () => {
  it('returns empty for CANCELLED/COMPLETED/NO_SHOW', () => {
    for (const status of ['CANCELLED', 'COMPLETED', 'NO_SHOW'] as const) {
      const badges = resolveBadges(makeBlock('x', 10, 0, 11, 0, status))
      expect(badges).toEqual([])
    }
  })

  it('returns empty when no badge fields', () => {
    expect(resolveBadges(makeBlock('x', 10, 0, 11, 0))).toEqual([])
  })

  it('returns tier 1 badges in priority order', () => {
    const block: CalendarBlock = {
      ...makeBlock('x', 10, 0, 11, 0),
      riskLevel: 'HIGH',
      paymentStatus: 'FAILED',
      unreadChatCount: 2,
      hasIntakeForm: true,
      intakeResponseSubmitted: false,
    }
    const badges = resolveBadges(block)
    expect(badges.map(b => b.key)).toEqual(['risk-high', 'payment-failed', 'chat', 'intake'])
    expect(badges.every(b => b.tier === 1)).toBe(true)
  })

  it('tier 2 badges follow tier 1', () => {
    const block: CalendarBlock = {
      ...makeBlock('x', 10, 0, 11, 0),
      riskLevel: 'MEDIUM',
      paymentStatus: 'PENDING',
      recurringBookingId: 'rec-1',
    }
    const badges = resolveBadges(block)
    expect(badges.map(b => b.key)).toEqual(['risk-medium', 'payment-pending', 'recurring'])
    expect(badges.every(b => b.tier === 2)).toBe(true)
  })

  it('tier 3 badges follow tier 2', () => {
    const block: CalendarBlock = {
      ...makeBlock('x', 10, 0, 11, 0),
      paymentStatus: 'CAPTURED',
      clientAlert: 'VIP',
    }
    const badges = resolveBadges(block)
    expect(badges.map(b => b.key)).toEqual(['payment-ok', 'alert'])
    expect(badges.every(b => b.tier === 3)).toBe(true)
  })

  it('shows a walk-in (off-platform) badge for WALK_IN bookings', () => {
    const block: CalendarBlock = { ...makeBlock('x', 10, 0, 11, 0), source: 'WALK_IN' }
    expect(resolveBadges(block).map(b => b.key)).toEqual(['walk-in'])
  })

  it('does not show a walk-in badge for platform bookings', () => {
    const block: CalendarBlock = { ...makeBlock('x', 10, 0, 11, 0), source: 'DIRECT' }
    expect(resolveBadges(block)).toEqual([])
  })

  it('does not show a walk-in badge (or crash) when source is undefined', () => {
    const block: CalendarBlock = { ...makeBlock('x', 10, 0, 11, 0) }
    expect(resolveBadges(block).find(b => b.key === 'walk-in')).toBeUndefined()
  })

  it('does not show intake badge when form submitted', () => {
    const block: CalendarBlock = {
      ...makeBlock('x', 10, 0, 11, 0),
      hasIntakeForm: true,
      intakeResponseSubmitted: true,
    }
    expect(resolveBadges(block)).toEqual([])
  })
})

describe('maxBadgesForHeight', () => {
  it('< 36 → 0', () => expect(maxBadgesForHeight(30)).toBe(0))
  it('36 → 1', () => expect(maxBadgesForHeight(36)).toBe(1))
  it('47 → 1', () => expect(maxBadgesForHeight(47)).toBe(1))
  it('48 → 2', () => expect(maxBadgesForHeight(48)).toBe(2))
  it('63 → 2', () => expect(maxBadgesForHeight(63)).toBe(2))
  it('64 → 4', () => expect(maxBadgesForHeight(64)).toBe(4))
  it('100 → 4', () => expect(maxBadgesForHeight(100)).toBe(4))
})

// ── Drag snap (C-4) ─────────────────────────────────────────────────

describe('snapToGrid', () => {
  it('snaps 0 → 0', () => expect(snapToGrid(0)).toBe(0))
  it('snaps 7 → 0 (rounds down)', () => expect(snapToGrid(7)).toBe(0))
  it('snaps 8 → 15 (rounds up)', () => expect(snapToGrid(8)).toBe(15))
  it('snaps 15 → 15', () => expect(snapToGrid(15)).toBe(15))
  it('snaps 22 → 15', () => expect(snapToGrid(22)).toBe(15))
  it('snaps 23 → 30', () => expect(snapToGrid(23)).toBe(30))
  it('snaps -10 → -15', () => expect(snapToGrid(-10)).toBe(-15))
  it('snaps 60 → 60', () => expect(snapToGrid(60)).toBe(60))
})

// ── Resize (T0.7) ───────────────────────────────────────────────────

describe('computeResizedMinutes', () => {
  it('extends: 60 min + 30px @1px/min → 90', () => expect(computeResizedMinutes(60, 30, 1)).toBe(90))
  it('shrinks: 60 min − 30px @1px/min → 30', () => expect(computeResizedMinutes(60, -30, 1)).toBe(30))
  it('snaps to the 15-min grid: 60 + 22px → 75', () => expect(computeResizedMinutes(60, 22, 1)).toBe(75))
  it('clamps to the 15-min minimum', () => expect(computeResizedMinutes(30, -100, 1)).toBe(15))
  it('clamps to the max', () => expect(computeResizedMinutes(60, 100_000, 1)).toBe(1440))
  it('density-aware: 60 + 30px @0.5px/min → 120', () => expect(computeResizedMinutes(60, 30, 0.5)).toBe(120))
  it('no-op when pxPerMinute ≤ 0', () => expect(computeResizedMinutes(60, 30, 0)).toBe(60))
  it('no-op when pxPerMinute is negative', () => expect(computeResizedMinutes(60, 30, -1)).toBe(60))
  it('no-op when pxPerMinute is NaN (e.g. heightPx / 0-duration)', () => expect(computeResizedMinutes(60, 30, NaN)).toBe(60))
  it('no-op when pxPerMinute is Infinity', () => expect(computeResizedMinutes(60, 30, Infinity)).toBe(60))
  it('clamps at the exact max with a small positive delta', () => expect(computeResizedMinutes(1440, 30, 1)).toBe(1440))
  it('clamps at the exact min with a small negative delta', () => expect(computeResizedMinutes(15, -8, 1)).toBe(15))
})

// ── Workload (C-6) ──────────────────────────────────────────────────

describe('computeWorkloadPercent', () => {
  const working: WorkingInterval[] = [{ startMinute: 540, endMinute: 1080 }] // 09:00-18:00 = 540 min

  function booking(startH: number, startM: number, endH: number, endM: number, status: BookingStatus = 'CONFIRMED') {
    return {
      startsAt: new Date(2026, 3, 4, startH, startM),
      endsAt: new Date(2026, 3, 4, endH, endM),
      status,
    }
  }

  it('returns null when no working intervals', () => {
    expect(computeWorkloadPercent([booking(10, 0, 11, 0)], [])).toBeNull()
  })

  it('returns 0 when no bookings', () => {
    expect(computeWorkloadPercent([], working)).toBe(0)
  })

  it('computes correct percentage for single booking', () => {
    // 1 hour = 60 min out of 540 = 11%
    expect(computeWorkloadPercent([booking(10, 0, 11, 0)], working)).toBe(11)
  })

  it('excludes CANCELLED bookings', () => {
    expect(computeWorkloadPercent([booking(10, 0, 11, 0, 'CANCELLED')], working)).toBe(0)
  })

  it('excludes COMPLETED bookings', () => {
    expect(computeWorkloadPercent([booking(10, 0, 11, 0, 'COMPLETED')], working)).toBe(0)
  })

  it('excludes NO_SHOW bookings', () => {
    expect(computeWorkloadPercent([booking(10, 0, 11, 0, 'NO_SHOW')], working)).toBe(0)
  })

  it('includes PENDING bookings', () => {
    expect(computeWorkloadPercent([booking(10, 0, 11, 0, 'PENDING')], working)).toBe(11)
  })

  it('includes CLIENT_ARRIVED bookings', () => {
    expect(computeWorkloadPercent([booking(10, 0, 11, 0, 'CLIENT_ARRIVED')], working)).toBe(11)
  })

  it('only counts overlap with working hours', () => {
    // Booking 08:00-10:00 but working starts at 09:00 → only 60 min overlap
    expect(computeWorkloadPercent([booking(8, 0, 10, 0)], working)).toBe(11)
  })

  it('clamps to 100% for overlapping bookings', () => {
    // 10 bookings of 1 hour each covers 600 min > 540 working
    const bookings = Array.from({ length: 10 }, (_, i) => booking(9 + i, 0, 10 + i, 0))
    expect(computeWorkloadPercent(bookings, working)).toBe(100)
  })

  it('handles split working intervals (lunch break)', () => {
    const split: WorkingInterval[] = [
      { startMinute: 540, endMinute: 780 },  // 09:00-13:00 = 240 min
      { startMinute: 840, endMinute: 1080 }, // 14:00-18:00 = 240 min
    ] // total 480 min
    // Booking 12:00-15:00 = overlap with first: 60min, overlap with second: 60min = 120 min
    expect(computeWorkloadPercent([booking(12, 0, 15, 0)], split)).toBe(25) // 120/480
  })

  it('returns 0 for booking entirely outside working hours', () => {
    expect(computeWorkloadPercent([booking(7, 0, 8, 0)], working)).toBe(0)
  })
})

describe('pxToMinutes', () => {
  it('HOUR_HEIGHT_PX pixels = 60 minutes', () => expect(pxToMinutes(HOUR_HEIGHT_PX)).toBe(60))
  it('half HOUR_HEIGHT_PX = 30 minutes', () => expect(pxToMinutes(HOUR_HEIGHT_PX / 2)).toBe(30))
  it('0px = 0 minutes', () => expect(pxToMinutes(0)).toBe(0))
  it('negative delta', () => expect(pxToMinutes(-HOUR_HEIGHT_PX)).toBe(-60))
})

describe('density-aware position helpers (B4)', () => {
  const start = new Date(2026, 3, 4, 10, 0)
  const end = new Date(2026, 3, 4, 11, 0)

  it('defaults to HOUR_HEIGHT_PX when no hourHeight is given (back-compat)', () => {
    expect(bookingTopPx(start, 9)).toBe(60)       // 1h after grid start @ 60px/hr
    expect(bookingHeightPx(start, end)).toBe(60)  // 1h @ 60px/hr
    expect(pxToMinutes(40)).toBe(40)
  })

  it('scales topPx / heightPx / pxToMinutes with a compact hourHeight (40)', () => {
    expect(bookingTopPx(start, 9, 40)).toBe(40)       // 1h @ 40px/hr
    expect(bookingHeightPx(start, end, 40)).toBe(40)
    expect(pxToMinutes(40, 40)).toBe(60)              // 40px = 60min at 40px/hr
  })

  it('scales the grid heightPx with hourHeight', () => {
    const schedule = { startTime: '09:00', endTime: '18:00' }
    const normal = computeGridConfig(schedule, [])           // 60px/hr
    const compact = computeGridConfig(schedule, [], 40)      // 40px/hr
    expect(compact.totalRows).toBe(normal.totalRows)
    expect(compact.heightPx).toBe(normal.totalRows * 40)
    expect(normal.heightPx).toBe(normal.totalRows * 60)
  })

  it('snap stays 15-min regardless of density (snap is minute-based)', () => {
    // A 30px drag at 40px/hr = 45min → snaps to 45 (3 slots), independent of px scale.
    expect(snapToGrid(pxToMinutes(30, 40))).toBe(45)
  })
})

describe('hasIntervalConflict', () => {
  const H = 3_600_000 // 1h in ms
  const at = (h: number) => h * H
  const intervals: BookingInterval[] = [
    { start: at(10), end: at(11) }, // 10:00–11:00
    { start: at(14), end: at(15) }, // 14:00–15:00
  ]

  it('returns false for a free slot between bookings', () => {
    expect(hasIntervalConflict(at(12), at(13), intervals)).toBe(false)
  })
  it('returns true when the candidate overlaps a booking', () => {
    expect(hasIntervalConflict(at(10) + 30 * 60_000, at(11) + 30 * 60_000, intervals)).toBe(true)
  })
  it('treats adjacency as free (half-open intervals)', () => {
    // candidate 11:00–12:00 starts exactly when the 10–11 booking ends → no conflict
    expect(hasIntervalConflict(at(11), at(12), intervals)).toBe(false)
    // candidate 09:00–10:00 ends exactly when the 10–11 booking starts → no conflict
    expect(hasIntervalConflict(at(9), at(10), intervals)).toBe(false)
  })
  it('detects a candidate fully containing a booking', () => {
    expect(hasIntervalConflict(at(9), at(16), intervals)).toBe(true)
  })
  it('returns false against an empty index', () => {
    expect(hasIntervalConflict(at(10), at(11), [])).toBe(false)
  })
})

describe('computeFreeWindows', () => {
  // 09:00–18:00 working day
  const working: WorkingInterval[] = [{ startMinute: 540, endMinute: 1080 }]

  it('returns the whole working interval when nothing is booked', () => {
    expect(computeFreeWindows(working, [], 30)).toEqual([
      { startMinute: 540, endMinute: 1080, durationMinutes: 540 },
    ])
  })

  it('returns gaps before/between/after bookings', () => {
    const busy = [
      { startMinute: 600, endMinute: 660 },  // 10:00–11:00
      { startMinute: 720, endMinute: 780 },  // 12:00–13:00
    ]
    expect(computeFreeWindows(working, busy, 30)).toEqual([
      { startMinute: 540, endMinute: 600, durationMinutes: 60 },   // 09:00–10:00
      { startMinute: 660, endMinute: 720, durationMinutes: 60 },   // 11:00–12:00
      { startMinute: 780, endMinute: 1080, durationMinutes: 300 }, // 13:00–18:00
    ])
  })

  it('drops gaps shorter than the threshold', () => {
    const busy = [
      { startMinute: 555, endMinute: 1080 }, // leaves only 09:00–09:15 (15 min)
    ]
    expect(computeFreeWindows(working, busy, 30)).toEqual([])
  })

  it('merges overlapping bookings before subtracting', () => {
    const busy = [
      { startMinute: 600, endMinute: 720 },
      { startMinute: 660, endMinute: 780 }, // overlaps the previous → 10:00–13:00 blocked
    ]
    expect(computeFreeWindows(working, busy, 30)).toEqual([
      { startMinute: 540, endMinute: 600, durationMinutes: 60 },
      { startMinute: 780, endMinute: 1080, durationMinutes: 300 },
    ])
  })

  it('returns nothing when there are no working intervals', () => {
    expect(computeFreeWindows([], [{ startMinute: 600, endMinute: 660 }], 30)).toEqual([])
  })
})
